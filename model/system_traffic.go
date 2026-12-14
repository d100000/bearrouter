package model

import (
	"context"
	"crypto/sha256"
	"fmt"
	"math"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// The durable checkpoint is independent of the short-lived resource charts.
// Baseline holds raw per-interface counters, while Uploaded and Downloaded
// only include deltas observed since this node started monitoring.
type SystemTrafficState struct {
	NodeKey       string `gorm:"type:varchar(64);primaryKey"`
	NodeName      string `gorm:"type:varchar(255);not null"`
	Config        string `gorm:"type:text;not null"`
	Baseline      string `gorm:"type:text;not null"`
	BootTime      int64
	ObservedSince int64
	LastSampleAt  int64
	LastGapAt     int64
	Uploaded      int64
	Downloaded    int64
	AlertCycle    int64
	AlertLevel    int
	NotifyAfter   int64
}

type SystemTrafficSample struct {
	NodeKey    string `gorm:"type:varchar(64);primaryKey"`
	SampledAt  int64  `gorm:"primaryKey;autoIncrement:false;index"`
	Uploaded   int64
	Downloaded int64
}

type TrafficCounters struct {
	Uploaded   uint64 `json:"up"`
	Downloaded uint64 `json:"down"`
}

const TrafficStaleSeconds = 120

func trafficNodeKey(node string) string {
	return fmt.Sprintf("%x", sha256.Sum256([]byte(node)))
}

func ListSystemTrafficNodes(ctx context.Context) ([]string, error) {
	var nodes []string
	err := DB.WithContext(ctx).Model(&SystemTrafficState{}).Order("node_name").Pluck("node_name", &nodes).Error
	return nodes, err
}

func GetSystemTrafficState(ctx context.Context, node string) (SystemTrafficState, error) {
	var state SystemTrafficState
	err := DB.WithContext(ctx).Where("node_key = ?", trafficNodeKey(node)).Find(&state).Error
	return state, err
}

// Only the policy changes. Both directions remain available for recalculating
// a cycle after changing the reset date, time zone or selected directions.
func SaveSystemTrafficConfig(ctx context.Context, node, config string) error {
	state := SystemTrafficState{NodeKey: trafficNodeKey(node), NodeName: node, Config: config}
	return DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&state).Error; err != nil {
			return err
		}
		// An upgraded allowance may cross both thresholds again in the same
		// billing cycle. Re-saving an identical policy must not re-arm alerts.
		return tx.Model(&SystemTrafficState{}).Where("node_key = ? AND config <> ?", state.NodeKey, config).
			Updates(map[string]any{"config": config, "alert_cycle": 0, "alert_level": 0, "notify_after": 0}).Error
	})
}

func SaveSystemTrafficReading(ctx context.Context, node string, at, boot int64, current map[string]TrafficCounters) (SystemTrafficState, error) {
	var state SystemTrafficState
	if len(current) == 0 {
		return state, nil
	}
	payload, err := common.Marshal(current)
	if err != nil {
		return state, err
	}
	key := trafficNodeKey(node)
	err = DB.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		initial := SystemTrafficState{NodeKey: key, NodeName: node}
		if err := tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&initial).Error; err != nil {
			return err
		}
		if err := lockForUpdate(tx).Where("node_key = ?", key).Take(&state).Error; err != nil {
			return err
		}
		if at/60 <= state.LastSampleAt/60 {
			return nil
		}
		if state.LastSampleAt == 0 {
			state.ObservedSince = at
		} else if boot != 0 && state.BootTime != 0 && boot != state.BootTime {
			state.LastGapAt = at
		} else {
			var previous map[string]TrafficCounters
			if err := common.UnmarshalJsonStr(state.Baseline, &previous); err != nil {
				return err
			}
			if len(previous) != len(current) || at-state.LastSampleAt > TrafficStaleSeconds {
				state.LastGapAt = at
			}
			for name, counters := range current {
				prior, ok := previous[name]
				if !ok || counters.Uploaded < prior.Uploaded || counters.Downloaded < prior.Downloaded {
					state.LastGapAt = at
					continue
				}
				up, down := counters.Uploaded-prior.Uploaded, counters.Downloaded-prior.Downloaded
				// Reject corrupt counters rather than wrapping a signed database total.
				if up > uint64(math.MaxInt64/2-state.Uploaded) || down > uint64(math.MaxInt64/2-state.Downloaded) {
					state.LastGapAt = at
					continue
				}
				state.Uploaded += int64(up)
				state.Downloaded += int64(down)
			}
		}
		state.BootTime, state.LastSampleAt, state.Baseline = boot, at, string(payload)
		if err := tx.Save(&state).Error; err != nil {
			return err
		}
		return tx.Create(&SystemTrafficSample{
			NodeKey: key, SampledAt: at, Uploaded: state.Uploaded, Downloaded: state.Downloaded,
		}).Error
	})
	return state, err
}

// A boundary typically falls a few seconds between samples. Interpolate
// just that interval; all complete intervals use exact integer counter deltas.
func (state SystemTrafficState) TrafficSince(ctx context.Context, since int64) (int64, int64, error) {
	if since >= state.LastSampleAt {
		return 0, 0, nil
	}
	if since <= state.ObservedSince {
		return state.Uploaded, state.Downloaded, nil
	}
	db := DB.WithContext(ctx)
	var before, after SystemTrafficSample
	if err := db.Where("node_key = ? AND sampled_at <= ?", state.NodeKey, since).
		Order("sampled_at DESC").Limit(1).Find(&before).Error; err != nil {
		return 0, 0, err
	}
	if before.SampledAt != since {
		if err := db.Where("node_key = ? AND sampled_at > ?", state.NodeKey, since).
			Order("sampled_at ASC").Limit(1).Find(&after).Error; err != nil {
			return 0, 0, err
		}
		if before.SampledAt == 0 {
			// A node that was offline longer than retention has no earlier anchor.
			before = after
		} else if after.SampledAt > before.SampledAt {
			fraction := float64(since-before.SampledAt) / float64(after.SampledAt-before.SampledAt)
			before.Uploaded += int64(math.Round(float64(after.Uploaded-before.Uploaded) * fraction))
			before.Downloaded += int64(math.Round(float64(after.Downloaded-before.Downloaded) * fraction))
		}
	}
	return state.Uploaded - before.Uploaded, state.Downloaded - before.Downloaded, nil
}

func DeleteExpiredSystemTrafficSamples(ctx context.Context, before int64) error {
	return DB.WithContext(ctx).Where("sampled_at < ?", before).Delete(&SystemTrafficSample{}).Error
}

// A short lease allows another minute tick to retry failed deliveries or a
// crashed sender. Successful sends persist the highest level for this cycle.
func (state SystemTrafficState) ClaimTrafficAlert(ctx context.Context, cycle int64, level int, now, retryAt int64) (bool, error) {
	result := DB.WithContext(ctx).Model(&SystemTrafficState{}).
		Where("node_key = ? AND config = ? AND notify_after <= ?", state.NodeKey, state.Config, now).
		Where("alert_cycle <> ? OR alert_level < ?", cycle, level).
		Update("notify_after", retryAt)
	return result.RowsAffected == 1, result.Error
}

func (state SystemTrafficState) FinishTrafficAlert(ctx context.Context, cycle int64, level int, retryAt int64) error {
	return DB.WithContext(ctx).Model(&SystemTrafficState{}).
		Where("node_key = ? AND config = ? AND notify_after = ?", state.NodeKey, state.Config, retryAt).
		Updates(map[string]any{"alert_cycle": cycle, "alert_level": level, "notify_after": 0}).Error
}
