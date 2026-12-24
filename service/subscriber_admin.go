package service

import (
	"cmp"
	"slices"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"gorm.io/gorm"
)

// Tags the console puts on subscribers.
const (
	SubscriberTagLoss     = "loss"
	SubscriberTagUpgrade  = "upgrade"
	SubscriberTagInactive = "inactive"
	SubscriberTagExpiring = "expiring"
	SubscriberTagShared   = "shared"
	SubscriberTagHealthy  = "healthy"

	subscriberExpiringDays = 7
	// Rules of the tags.
	upgradeWindow5hHits    = 3
	upgradeMonthRatio      = 0.9
	inactiveAfterDays      = 7
	inactiveActiveDayRatio = 0.2
	sharedDailyAddresses   = 8

	secondsPerDay = 24 * 60 * 60
)

// Subscriber is one row of the subscriber management. Usage, cost and paid
// cover the current quota month.
type Subscriber struct {
	UserId         int                      `json:"user_id"`
	Username       string                   `json:"username"`
	Email          string                   `json:"email"`
	Tags           []string                 `json:"tags"`
	SubscriptionId int                      `json:"subscription_id"`
	PlanId         int                      `json:"plan_id"`
	PlanTitle      string                   `json:"plan_title"`
	Period         string                   `json:"period"`
	Vip            bool                     `json:"vip"`
	Status         string                   `json:"status"`
	EndTime        int64                    `json:"end_time"`
	DaysLeft       int64                    `json:"days_left"`
	Windows        []model.QuotaWindowState `json:"windows"`
	SubQuota       int64                    `json:"subscription_quota"`
	WalletQuota    int64                    `json:"wallet_quota"`
	CostQuota      float64                  `json:"cost_quota"`
	Paid           float64                  `json:"paid"`
	Margin         float64                  `json:"margin"`
	LastRequestAt  int64                    `json:"last_request_at"`

	sub     model.UserSubscription
	setting string
	stats   subscriberStats
}

type subscriberStats struct {
	cycleStart, cycleEnd int64
	hits5h, hitsWeek     int64
	hitsMonth            int64
	rateLimited, blocked int64
	peakConcurrency      int
	activeDays           int
	elapsedDays          int64
	weekQuota            int64
	keys, addresses      int
	busiestAddresses     int
}

// SubscriberQuery filters and sorts the subscriber list.
type SubscriberQuery struct {
	Keyword string
	PlanId  int
	Status  string
	Tag     string
	Loss    bool
	Sort    string
	Desc    bool
}

// SubscriberMetrics are the figures that tell whether a subscriber pays off,
// may leave or needs a higher plan. Ratios are fractions of 1.
type SubscriberMetrics struct {
	QuotaUtilization     float64          `json:"quota_utilization"`
	ProjectedExhaustAt   int64            `json:"projected_exhaust_at"`
	WindowHits           map[string]int64 `json:"window_hits"`
	CostRecovery         float64          `json:"cost_recovery"`
	WalletShare          float64          `json:"wallet_share"`
	ActiveDayRatio       float64          `json:"active_day_ratio"`
	PeakConcurrencyRatio float64          `json:"peak_concurrency_ratio"`
	KeyCount             int              `json:"key_count"`
	IpCount              int              `json:"ip_count"`
}

type SubscriberLimits struct {
	RateLimited     int64 `json:"rate_limited"`
	Blocked         int64 `json:"blocked"`
	PeakConcurrency int   `json:"peak_concurrency"`
	Hits5h          int64 `json:"hits_5h"`
	HitsWeek        int64 `json:"hits_week"`
	HitsMonth       int64 `json:"hits_month"`
}

type SubscriberModelUsage struct {
	Model    string  `json:"model"`
	Requests int64   `json:"requests"`
	Quota    int64   `json:"quota"`
	Share    float64 `json:"share"`
}

type SubscriberDetail struct {
	Subscriber
	StartTime      int64                        `json:"start_time"`
	DaysTotal      int64                        `json:"days_total"`
	PaidTotal      float64                      `json:"paid_total"`
	RenewCount     int                          `json:"renew_count"`
	UpgradeCount   int                          `json:"upgrade_count"`
	BalanceUsage   SubscriberBalanceUsage       `json:"balance_usage"`
	VipEndTime     int64                        `json:"vip_end_time"`
	MaxConcurrency int                          `json:"max_concurrency"`
	Rpm            int                          `json:"rpm"`
	Metrics        SubscriberMetrics            `json:"metrics"`
	Limits         SubscriberLimits             `json:"limits"`
	Models         []SubscriberModelUsage       `json:"models"`
	Orders         []model.SubscriptionOrderRow `json:"orders"`
	ModelRatios    []model.UserModelRatio       `json:"model_ratios"`
}

type SubscriberBalanceUsage struct {
	Enabled    bool `json:"enabled"`
	DailyLimit int  `json:"daily_limit"`
}

// QuotaToUSD converts a sum of quota units to USD for the reports.
func QuotaToUSD(quota float64) float64 { return quota / common.QuotaPerUnit }

// loadSubscribers builds the rows of one user, or of every user.
func loadSubscribers(userId int, keyword string) ([]Subscriber, error) {
	if err := model.FlushUsage(); err != nil {
		return nil, err
	}
	now := common.GetTimestamp()
	users, err := model.ListSubscriberUsers(keyword)
	if err != nil {
		return nil, err
	}
	accounts := make(map[int]model.SubscriberUser, len(users))
	for _, user := range users {
		accounts[user.Id] = user
	}
	subs, err := model.ListLatestSubscriptions(userId)
	if err != nil {
		return nil, err
	}
	// The current quota month of a subscription started 31 days ago at most;
	// ended ones show their last month.
	fromDay := model.UsageDay(now - 32*secondsPerDay)
	for _, sub := range subs {
		windows := sub.Windows(min(now, sub.EndTime-1))
		fromDay = min(fromDay, model.UsageDay(windows[len(windows)-1].StartAt))
	}
	if userId > 0 {
		fromDay = ""
	}
	days, err := model.GetUsageDaysOf(userId, fromDay)
	if err != nil {
		return nil, err
	}
	daysByUser := make(map[int][]model.SubscriptionUsageDay, len(subs))
	for _, day := range days {
		daysByUser[day.UserId] = append(daysByUser[day.UserId], day)
	}
	sources, err := model.CountUsageSources(userId, model.UsageDay(now-30*secondsPerDay))
	if err != nil {
		return nil, err
	}
	sourcesByUser := map[int][]model.UsageSourceCount{}
	for _, source := range sources {
		sourcesByUser[source.UserId] = append(sourcesByUser[source.UserId], source)
	}
	vips, err := model.ActiveVipUsers(now)
	if err != nil {
		return nil, err
	}
	rows := make([]Subscriber, 0, len(subs))
	for _, sub := range subs {
		account, ok := accounts[sub.UserId]
		if !ok {
			continue
		}
		row := newSubscriber(sub, now, daysByUser[sub.UserId], sourcesByUser[sub.UserId])
		row.Username, row.Email, row.setting, row.Vip = account.Username, account.Email, account.Setting, vips[sub.UserId]
		rows = append(rows, row)
	}
	return rows, nil
}

func newSubscriber(sub model.UserSubscription, now int64, days []model.SubscriptionUsageDay, sources []model.UsageSourceCount) Subscriber {
	at := min(now, sub.EndTime-1)
	row := Subscriber{
		UserId: sub.UserId, SubscriptionId: sub.Id, PlanId: sub.PlanId, PlanTitle: sub.Terms.Title, Period: sub.Period,
		EndTime: sub.EndTime, DaysLeft: max((sub.EndTime-now+secondsPerDay-1)/secondsPerDay, 0), Windows: sub.Windows(at), sub: sub, Tags: []string{},
	}
	row.Status = "expired"
	if sub.InForce(now) {
		row.Status = "active"
		if row.DaysLeft <= subscriberExpiringDays {
			row.Status = "expiring"
		}
	}
	month := row.Windows[len(row.Windows)-1]
	stats := &row.stats
	stats.cycleStart, stats.cycleEnd = month.StartAt, min(month.ResetAt, sub.EndTime)
	stats.elapsedDays = max((at-stats.cycleStart)/secondsPerDay+1, 1)
	firstDay, lastDay, weekDay := model.UsageDay(stats.cycleStart), model.UsageDay(at), model.UsageDay(at-6*secondsPerDay)
	for _, day := range days {
		row.LastRequestAt = max(row.LastRequestAt, day.LastRequestAt)
		if day.Day < firstDay || day.Day > lastDay {
			continue
		}
		row.SubQuota += day.SubQuota
		row.WalletQuota += day.WalletQuota
		row.CostQuota += day.SubCost
		stats.hits5h += day.Hits5h
		stats.hitsWeek += day.HitsWeek
		stats.hitsMonth += day.HitsMonth
		stats.rateLimited += day.RateLimited
		stats.blocked += day.Blocked
		stats.peakConcurrency = max(stats.peakConcurrency, day.PeakConcurrency)
		if day.Requests > 0 {
			stats.activeDays++
		}
		if day.Day >= weekDay {
			stats.weekQuota += day.SubQuota
		}
	}
	for _, source := range sources {
		if source.Kind == model.UsageSourceKindIP {
			stats.addresses, stats.busiestAddresses = source.Total, source.Busiest
		} else {
			stats.keys = source.Total
		}
	}
	for _, period := range sub.PaidPeriods {
		row.Paid += period.Amortized(stats.cycleStart, month.ResetAt, sub.EndTime)
	}
	row.Margin = row.Paid - QuotaToUSD(row.CostQuota)
	row.tag(now, month)
	return row
}

func (s *Subscriber) tag(now int64, month model.QuotaWindowState) {
	stats := s.stats
	if s.Status == "expiring" {
		s.Tags = append(s.Tags, SubscriberTagExpiring)
	}
	// A free subscription is not a pricing problem.
	if s.sub.PaidTotal > 0 && s.Margin < 0 {
		s.Tags = append(s.Tags, SubscriberTagLoss)
	}
	if stats.hitsMonth > 0 || stats.hitsWeek > 0 || stats.hits5h >= upgradeWindow5hHits || month.Ratio >= upgradeMonthRatio {
		s.Tags = append(s.Tags, SubscriberTagUpgrade)
	}
	if s.Status != "expired" && now-s.sub.StartTime > inactiveAfterDays*secondsPerDay &&
		(now-s.LastRequestAt > inactiveAfterDays*secondsPerDay ||
			stats.elapsedDays >= inactiveAfterDays && float64(stats.activeDays)/float64(stats.elapsedDays) < inactiveActiveDayRatio) {
		s.Tags = append(s.Tags, SubscriberTagInactive)
	}
	if stats.busiestAddresses >= sharedDailyAddresses {
		s.Tags = append(s.Tags, SubscriberTagShared)
	}
	if len(s.Tags) == 0 && s.Status != "expired" {
		s.Tags = append(s.Tags, SubscriberTagHealthy)
	}
}

// ListSubscribers returns a page of the subscribers.
func ListSubscribers(query SubscriberQuery, offset, limit int) ([]Subscriber, int, error) {
	rows, err := loadSubscribers(0, strings.TrimSpace(query.Keyword))
	if err != nil {
		return nil, 0, err
	}
	rows = slices.DeleteFunc(rows, func(row Subscriber) bool {
		status := row.Status
		if query.Status == "active" && status == "expiring" {
			status = "active"
		}
		return query.PlanId > 0 && row.PlanId != query.PlanId || query.Status != "" && status != query.Status ||
			query.Tag != "" && !slices.Contains(row.Tags, query.Tag) || query.Loss && !slices.Contains(row.Tags, SubscriberTagLoss)
	})
	slices.SortStableFunc(rows, func(a, b Subscriber) int {
		order := 0
		switch query.Sort {
		case "end_time":
			order = cmp.Compare(a.EndTime, b.EndTime)
		case "cost":
			order = cmp.Compare(a.CostQuota, b.CostQuota)
		case "margin":
			order = cmp.Compare(a.Margin, b.Margin)
		case "last_request":
			order = cmp.Compare(a.LastRequestAt, b.LastRequestAt)
		default:
			order = cmp.Compare(a.SubQuota, b.SubQuota)
		}
		if query.Desc {
			order = -order
		}
		return cmp.Or(order, cmp.Compare(a.UserId, b.UserId))
	})
	total := len(rows)
	start := min(max(offset, 0), total)
	return rows[start:min(start+limit, total)], total, nil
}

func loadSubscriber(userId int) (*Subscriber, error) {
	rows, err := loadSubscribers(userId, "")
	if err != nil {
		return nil, err
	}
	if len(rows) == 0 {
		return nil, gorm.ErrRecordNotFound
	}
	return &rows[0], nil
}

// GetSubscriberDetail returns everything the console shows about a subscriber.
func GetSubscriberDetail(userId int) (*SubscriberDetail, error) {
	row, err := loadSubscriber(userId)
	if err != nil {
		return nil, err
	}
	sub, stats := row.sub, row.stats
	detail := &SubscriberDetail{
		Subscriber: *row, StartTime: sub.StartTime, DaysTotal: (sub.EndTime - sub.StartTime + secondsPerDay/2) / secondsPerDay,
		PaidTotal: sub.PaidTotal, RenewCount: sub.RenewCount, UpgradeCount: sub.UpgradeCount,
		MaxConcurrency: sub.Terms.MaxConcurrency, Rpm: sub.Terms.Rpm, Models: []SubscriberModelUsage{},
		Limits: SubscriberLimits{
			RateLimited: stats.rateLimited, Blocked: stats.blocked, PeakConcurrency: stats.peakConcurrency,
			Hits5h: stats.hits5h, HitsWeek: stats.hitsWeek, HitsMonth: stats.hitsMonth,
		},
	}
	setting := dto.UserSetting{}
	if row.setting != "" {
		if err := common.UnmarshalJsonStr(row.setting, &setting); err != nil {
			return nil, err
		}
	}
	detail.BalanceUsage = SubscriberBalanceUsage{Enabled: BalanceUsageEnabled(setting), DailyLimit: setting.BalanceDailyLimit}
	vip, err := model.GetUserVip(userId)
	if err != nil {
		return nil, err
	}
	detail.VipEndTime = vip.EndTime
	detail.Metrics = row.metrics(common.GetTimestamp())

	at := min(common.GetTimestamp(), sub.EndTime-1)
	usage, err := model.SumUsageFacts(model.UsageDay(stats.cycleStart), model.UsageDay(at), "", userId, "model_name")
	if err != nil {
		return nil, err
	}
	total := int64(0)
	for _, item := range usage {
		total += item.Quota
	}
	for _, item := range usage {
		detail.Models = append(detail.Models, SubscriberModelUsage{
			Model: item.ModelName, Requests: item.Requests, Quota: item.Quota, Share: ratioOf(float64(item.Quota), float64(total)),
		})
	}
	slices.SortFunc(detail.Models, func(a, b SubscriberModelUsage) int {
		return cmp.Or(cmp.Compare(b.Quota, a.Quota), cmp.Compare(a.Model, b.Model))
	})

	if detail.Orders, _, err = model.ListSubscriptionOrders(userId, 0, 50); err != nil {
		return nil, err
	}
	ids := make([]int, len(detail.Orders))
	for index, order := range detail.Orders {
		ids[index] = order.Id
	}
	commissions, err := model.CommissionQuotaByOrder(ids)
	if err != nil {
		return nil, err
	}
	for index := range detail.Orders {
		detail.Orders[index].CommissionQuota = commissions[detail.Orders[index].Id]
	}
	detail.ModelRatios, err = model.GetUserModelRatios(userId)
	return detail, err
}

func (s *Subscriber) metrics(now int64) SubscriberMetrics {
	stats := s.stats
	month := s.Windows[len(s.Windows)-1]
	metrics := SubscriberMetrics{
		QuotaUtilization: month.Ratio,
		WindowHits:       map[string]int64{model.QuotaWindow5h: stats.hits5h, model.QuotaWindowWeek: stats.hitsWeek, model.QuotaWindowMonth: stats.hitsMonth},
		CostRecovery:     ratioOf(QuotaToUSD(s.CostQuota), s.Paid),
		WalletShare:      ratioOf(float64(s.WalletQuota), float64(s.WalletQuota+s.SubQuota)),
		ActiveDayRatio:   min(float64(stats.activeDays)/float64(stats.elapsedDays), 1),
		KeyCount:         stats.keys, IpCount: stats.addresses,
	}
	metrics.PeakConcurrencyRatio = ratioOf(float64(stats.peakConcurrency), float64(s.sub.Terms.MaxConcurrency))
	if month.Limit > 0 && s.Status != "expired" {
		if month.Used >= month.Limit {
			metrics.ProjectedExhaustAt = now
		} else if stats.weekQuota > 0 {
			daily := float64(stats.weekQuota) / float64(min(stats.elapsedDays, 7))
			exhaustAt := now + int64(min(float64(month.Limit-month.Used)/daily, 366)*secondsPerDay)
			if exhaustAt < stats.cycleEnd {
				metrics.ProjectedExhaustAt = exhaustAt
			}
		}
	}
	return metrics
}

func ratioOf(value, total float64) float64 {
	if total <= 0 {
		return 0
	}
	return value / total
}

// SubscriberDay is one day of a subscriber's consumption curve.
type SubscriberDay struct {
	Day         string  `json:"day"`
	Requests    int64   `json:"requests"`
	SubQuota    int64   `json:"subscription_quota"`
	WalletQuota int64   `json:"wallet_quota"`
	CostQuota   float64 `json:"cost_quota"`
}

// GetSubscriberDays returns the consumption curve of a subscriber and the
// daily share of the month quota.
func GetSubscriberDays(userId int, span string) ([]SubscriberDay, int64, error) {
	row, err := loadSubscriber(userId)
	if err != nil {
		return nil, 0, err
	}
	now := common.GetTimestamp()
	from := model.UsageDayStart(now, 29)
	to := now
	switch span {
	case "7":
		from = model.UsageDayStart(now, 6)
	case "period":
		to = min(now, row.sub.EndTime)
		from = row.sub.StartTime
		if period := row.sub.CurrentPeriod(now); period != nil {
			from = period.Start
		}
	}
	rows, err := model.GetUsageDays(userId, from, to)
	if err != nil {
		return nil, 0, err
	}
	days := make([]SubscriberDay, 0, len(rows))
	for _, day := range rows {
		days = append(days, SubscriberDay{Day: day.Day, Requests: day.Requests, SubQuota: day.SubQuota, WalletQuota: day.WalletQuota, CostQuota: day.SubCost + day.WalletCost})
	}
	return days, row.sub.Terms.WindowMonthQuota / 30, nil
}
