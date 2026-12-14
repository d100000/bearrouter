package service

import (
	"context"
	"errors"
	"fmt"
	"html"
	"maps"
	"math"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/dto"
)

const trafficHistoryRetention = 35 * 24 * time.Hour

var (
	ErrTrafficNode   = errors.New("traffic monitoring is not available for this node")
	ErrTrafficConfig = errors.New("invalid network traffic settings")
)

type TrafficConfig struct {
	LimitGB          float64 `json:"limit_gb"`
	Upload           bool    `json:"upload"`
	Download         bool    `json:"download"`
	ResetDay         int     `json:"reset_day"`
	ResetTime        string  `json:"reset_time"`
	UTCOffsetMinutes int     `json:"utc_offset_minutes"`
	WarningPercent   int     `json:"warning_percent"`
	Notify           bool    `json:"notify"`
}

type TrafficSnapshot struct {
	Node            string        `json:"node"`
	Nodes           []string      `json:"nodes"`
	Config          TrafficConfig `json:"config"`
	UploadedBytes   int64         `json:"uploaded_bytes"`
	DownloadedBytes int64         `json:"downloaded_bytes"`
	UsedBytes       int64         `json:"used_bytes"`
	Last24hBytes    int64         `json:"last_24h_bytes"`
	ProjectedBytes  *int64        `json:"projected_bytes"`
	CycleStart      int64         `json:"cycle_start"`
	CycleEnd        int64         `json:"cycle_end"`
	ObservedSince   int64         `json:"observed_since"`
	LastSampleAt    int64         `json:"last_sample_at"`
	ServerTime      int64         `json:"server_time"`
	Status          string        `json:"status"`
	Partial         bool          `json:"partial"`
	Interfaces      []string      `json:"interfaces"`
}

func (c TrafficConfig) valid() bool {
	_, err := time.Parse("15:04", c.ResetTime)
	return err == nil && len(c.ResetTime) == 5 && c.ResetDay >= 1 && c.ResetDay <= 31 &&
		c.UTCOffsetMinutes >= -720 && c.UTCOffsetMinutes <= 840 && c.UTCOffsetMinutes%15 == 0 &&
		c.WarningPercent >= 1 && c.WarningPercent <= 99 && (c.Upload || c.Download) &&
		c.LimitGB >= 0 && c.LimitGB <= 1_000_000 && math.Round(c.LimitGB*1000)/1000 == c.LimitGB
}

func (c TrafficConfig) cycle(now time.Time) (int64, int64) {
	location := time.FixedZone("", c.UTCOffsetMinutes*60)
	year, month, _ := now.In(location).Date()
	reset, _ := time.Parse("15:04", c.ResetTime)
	// Clamp each month independently so February never shifts a March 31 reset.
	boundary := func(m time.Month) time.Time {
		lastDay := time.Date(year, m+1, 0, 0, 0, 0, 0, location).Day()
		return time.Date(year, m, min(c.ResetDay, lastDay), reset.Hour(), reset.Minute(), 0, 0, location)
	}
	start := boundary(month)
	if now.Before(start) {
		return boundary(month - 1).Unix(), start.Unix()
	}
	return start.Unix(), boundary(month + 1).Unix()
}

func (c TrafficConfig) selected(up, down int64) int64 {
	if !c.Upload {
		return down
	}
	if !c.Download {
		return up
	}
	return up + down
}

func (c TrafficConfig) status(used int64) string {
	// Server plans use decimal GB. The smallest configurable unit is 1 MB.
	limit := int64(math.Round(c.LimitGB*1000)) * 1_000_000
	switch {
	case limit == 0:
		return "unlimited"
	case used >= limit:
		return "exceeded"
	case used >= limit*int64(c.WarningPercent)/100:
		return "warning"
	default:
		return "normal"
	}
}

func trafficSnapshot(ctx context.Context, state model.SystemTrafficState, now time.Time) (TrafficSnapshot, error) {
	cfg := TrafficConfig{Upload: true, Download: true, ResetDay: 1, ResetTime: "00:00", UTCOffsetMinutes: 480, WarningPercent: 80, Notify: true}
	if state.Config != "" {
		if err := common.UnmarshalJsonStr(state.Config, &cfg); err != nil || !cfg.valid() {
			return TrafficSnapshot{}, ErrTrafficConfig
		}
	}
	start, end := cfg.cycle(now)
	stale := state.LastSampleAt == 0 || now.Unix()-state.LastSampleAt > model.TrafficStaleSeconds
	result := TrafficSnapshot{
		Node: state.NodeName, Config: cfg, ServerTime: now.Unix(), CycleStart: start, CycleEnd: end,
		ObservedSince: state.ObservedSince, LastSampleAt: state.LastSampleAt, Interfaces: []string{},
		Partial: stale || state.ObservedSince > start || state.LastGapAt >= start,
	}
	if state.Baseline != "" {
		var counters map[string]model.TrafficCounters
		if err := common.UnmarshalJsonStr(state.Baseline, &counters); err != nil {
			return TrafficSnapshot{}, err
		}
		result.Interfaces = slices.Sorted(maps.Keys(counters))
	}
	up, down, err := state.TrafficSince(ctx, start)
	if err != nil {
		return TrafficSnapshot{}, err
	}
	result.UploadedBytes, result.DownloadedBytes = up, down
	result.UsedBytes = cfg.selected(up, down)
	result.Status = cfg.status(result.UsedBytes)
	windowStart := now.Add(-24 * time.Hour).Unix()
	up, down, err = state.TrafficSince(ctx, windowStart)
	if err != nil {
		return TrafficSnapshot{}, err
	}
	result.Last24hBytes = cfg.selected(up, down)
	seconds := state.LastSampleAt - max(windowStart, state.ObservedSince)
	if !stale && seconds >= 3600 && state.LastGapAt < windowStart {
		projected := float64(result.UsedBytes) + float64(result.Last24hBytes)*float64(end-now.Unix())/float64(seconds)
		if projected < math.MaxInt64 {
			value := int64(math.Round(projected))
			result.ProjectedBytes = &value
		}
	}
	return result, nil
}

// SystemTraffic returns the same per-node view to the dashboard, scheduler and
// performance monitor. A configuration update never creates a remote node.
func SystemTraffic(ctx context.Context, node string, update *TrafficConfig) (TrafficSnapshot, error) {
	if strings.TrimSpace(node) == "" || len(node) > 255 {
		return TrafficSnapshot{}, ErrTrafficNode
	}
	if update != nil && !update.valid() {
		return TrafficSnapshot{}, ErrTrafficConfig
	}
	state, err := model.GetSystemTrafficState(ctx, node)
	if err != nil {
		return TrafficSnapshot{}, err
	}
	current := common.GetNodeIdentity().Name
	if state.NodeKey == "" && node != current {
		return TrafficSnapshot{}, ErrTrafficNode
	}
	state.NodeName = node
	nodes, err := model.ListSystemTrafficNodes(ctx)
	if err != nil {
		return TrafficSnapshot{}, err
	}
	if current != "" && !slices.Contains(nodes, current) {
		nodes = append(nodes, current)
		slices.Sort(nodes)
	}
	if update != nil {
		config, err := common.Marshal(update)
		if err != nil {
			return TrafficSnapshot{}, err
		}
		state.Config = string(config)
	}
	result, err := trafficSnapshot(ctx, state, time.Now())
	if err != nil {
		return TrafficSnapshot{}, err
	}
	if update != nil {
		if err := model.SaveSystemTrafficConfig(ctx, node, state.Config); err != nil {
			return TrafficSnapshot{}, err
		}
	}
	result.Nodes = nodes
	return result, nil
}

func checkTrafficAlert(ctx context.Context, state model.SystemTrafficState, now time.Time) error {
	if state.Config == "" || state.NotifyAfter > now.Unix() {
		return nil
	}
	snapshot, err := trafficSnapshot(ctx, state, now)
	if err != nil {
		return err
	}
	if !snapshot.Config.Notify || now.Unix()-state.LastSampleAt > model.TrafficStaleSeconds {
		return nil
	}
	var level int
	var subjectKey string
	switch snapshot.Status {
	case "warning":
		level, subjectKey = 1, i18n.MsgTrafficWarningSubject
	case "exceeded":
		level, subjectKey = 2, i18n.MsgTrafficLimitSubject
	default:
		return nil
	}
	if state.AlertCycle == snapshot.CycleStart && state.AlertLevel >= level {
		return nil
	}
	retryAt := now.Add(10 * time.Minute).Unix()
	claimed, err := state.ClaimTrafficAlert(ctx, snapshot.CycleStart, level, now.Unix(), retryAt)
	if err != nil || !claimed {
		return err
	}
	kind := fmt.Sprintf("server_traffic_%s_%d", state.NodeKey, level)
	sent := notifyAdmins(kind, func(role int, _ dto.UserSetting) bool {
		return role == common.RoleRootUser
	}, func(lang string) (string, string) {
		params := map[string]any{
			"Node":  html.EscapeString(snapshot.Node),
			"Used":  fmt.Sprintf("%.3f", float64(snapshot.UsedBytes)/1e9),
			"Limit": fmt.Sprintf("%.3f", snapshot.Config.LimitGB),
			"Reset": time.Unix(snapshot.CycleEnd, 0).In(time.FixedZone("", snapshot.Config.UTCOffsetMinutes*60)).Format(time.RFC3339),
		}
		return i18n.Translate(lang, subjectKey), i18n.Translate(lang, i18n.MsgTrafficNoticeContent, params)
	})
	if sent == 0 {
		return nil
	}
	return state.FinishTrafficAlert(ctx, snapshot.CycleStart, level, retryAt)
}
