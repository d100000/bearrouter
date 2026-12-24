package model

import (
	"errors"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// Billing periods a plan (or the VIP membership) is sold for.
const (
	BillingPeriodMonth   = "month"
	BillingPeriodQuarter = "quarter"
	BillingPeriodYear    = "year"
)

// BillingPeriods lists the periods from the shortest to the longest.
var BillingPeriods = []string{BillingPeriodMonth, BillingPeriodQuarter, BillingPeriodYear}

// Quota windows of a subscription. Every request counts in all of them.
const (
	QuotaWindow5h    = "5h"
	QuotaWindowWeek  = "week"
	QuotaWindowMonth = "month"

	quotaWindow5hSeconds   = 5 * 60 * 60
	quotaWindowWeekSeconds = 7 * 24 * 60 * 60

	subscriptionTermsVersion = 1
)

// QuotaWindows lists the windows from the shortest to the longest.
var QuotaWindows = []string{QuotaWindow5h, QuotaWindowWeek, QuotaWindowMonth}

// PlanText is the plan content in one language other than the default one.
type PlanText struct {
	Title       string `json:"title,omitempty"`
	Subtitle    string `json:"subtitle,omitempty"`
	Description string `json:"description,omitempty"`
}

// SubscriptionTerms is what a subscription entitles its user to. The user
// keeps the terms of the purchase when the plan changes later.
type SubscriptionTerms struct {
	// Version 0 marks a subscription sold before windows existed: it has no
	// window, concurrency or model restriction.
	Version          int      `json:"version"`
	Title            string   `json:"title"`
	LevelRank        int      `json:"level_rank"`
	Window5hQuota    int64    `json:"window_5h_quota"`
	WindowWeekQuota  int64    `json:"window_week_quota"`
	WindowMonthQuota int64    `json:"window_month_quota"`
	MaxConcurrency   int      `json:"max_concurrency"`
	Rpm              int      `json:"rpm"`
	AllModels        bool     `json:"all_models"`
	Models           []string `json:"models"`
}

// Limit returns the quota of a window; 0 is unlimited.
func (t SubscriptionTerms) Limit(window string) int64 {
	switch window {
	case QuotaWindow5h:
		return t.Window5hQuota
	case QuotaWindowWeek:
		return t.WindowWeekQuota
	default:
		return t.WindowMonthQuota
	}
}

// AllowsModel reports whether the model consumes subscription quota.
// balanceOnly tells whether the administrator currently keeps the model out
// of subscriptions: it applies to models added after the purchase only.
func (t SubscriptionTerms) AllowsModel(modelName string, balanceOnly bool) bool {
	if t.Version == 0 {
		return !balanceOnly
	}
	if listsModel(t.Models, modelName) {
		return true
	}
	return t.AllModels && !balanceOnly
}

// PaidPeriod is one billing period of a subscription. Price is the plan's
// price when it was bought and Paid what the user paid for it, both in USD.
type PaidPeriod struct {
	Start  int64   `json:"start"`
	End    int64   `json:"end"`
	Period string  `json:"period"`
	PlanId int     `json:"plan_id"`
	Price  float64 `json:"price"`
	Paid   float64 `json:"paid"`
	// Terms take effect when the period starts; nil once they are in force.
	Terms *SubscriptionTerms `json:"terms,omitempty"`
}

// QuotaWindowState is one window of a subscription at a point in time.
type QuotaWindowState struct {
	Key   string  `json:"key"`
	Limit int64   `json:"limit"`
	Used  int64   `json:"used"`
	Ratio float64 `json:"ratio"`
	// ResetAt is 0 when the window has not started.
	ResetAt int64 `json:"reset_at"`
	StartAt int64 `json:"-"`
}

// QuotaWindowExhaustedError is returned when a window cannot hold a request.
type QuotaWindowExhaustedError struct {
	QuotaWindowState
}

func (e *QuotaWindowExhaustedError) Error() string {
	return "subscription quota insufficient: " + e.Key + " window exhausted"
}

// QuotaWindowAlert reports that a window passed 80% or 100% of its quota.
type QuotaWindowAlert struct {
	UserId         int
	SubscriptionId int
	PlanTitle      string
	Percent        int
	Window         QuotaWindowState
}

// OnQuotaWindowAlert is called after the consumption that caused the alert is
// committed. Each alert fires once per window instance.
var OnQuotaWindowAlert func(alert QuotaWindowAlert)

// ValidBillingPeriod reports whether period is one of BillingPeriods.
func ValidBillingPeriod(period string) bool {
	return slices.Contains(BillingPeriods, period)
}

func billingPeriodMonths(period string) int {
	switch period {
	case BillingPeriodQuarter:
		return 3
	case BillingPeriodYear:
		return 12
	default:
		return 1
	}
}

// addMonths moves t by whole months and keeps the last day of a shorter month:
// one month after January 31 is February 28, not March 3.
func addMonths(t time.Time, months int) time.Time {
	first := time.Date(t.Year(), t.Month(), 1, t.Hour(), t.Minute(), t.Second(), 0, t.Location()).AddDate(0, months, 0)
	lastDay := first.AddDate(0, 1, -1).Day()
	return first.AddDate(0, 0, min(t.Day(), lastDay)-1)
}

// AddBillingPeriod returns the end of a billing period that starts at start.
func AddBillingPeriod(start int64, period string) int64 {
	return addMonths(time.Unix(start, 0), billingPeriodMonths(period)).Unix()
}

// PriceOf returns the price of a period and whether it is on sale.
func (p *SubscriptionPlan) PriceOf(period string) (float64, bool) {
	price, ok := p.PeriodPrices[period]
	return price.Price, ok && price.Enabled
}

// DefaultPeriod is the shortest period on sale.
func (p *SubscriptionPlan) DefaultPeriod() string {
	for _, period := range BillingPeriods {
		if p.PeriodPrices[period].Enabled {
			return period
		}
	}
	return BillingPeriodMonth
}

// legacyPeriod maps the duration of a plan without period prices to a period.
func (p *SubscriptionPlan) legacyPeriod() string {
	switch {
	case p.DurationUnit == SubscriptionDurationYear, p.DurationUnit == SubscriptionDurationMonth && p.DurationValue >= 12:
		return BillingPeriodYear
	case p.DurationUnit == SubscriptionDurationMonth && p.DurationValue >= 3:
		return BillingPeriodQuarter
	default:
		return BillingPeriodMonth
	}
}

// ResolvedModels returns the models the plan includes today: enabled models
// that the administrator allows in subscriptions.
func (p *SubscriptionPlan) ResolvedModels(eligible []string) []string {
	if p.AllModels {
		return slices.Clone(eligible)
	}
	return slices.DeleteFunc(slices.Clone(eligible), func(name string) bool { return !listsModel(p.Models, name) })
}

// listsModel reports whether a list of models covers a model. Like channel
// routing it also accepts the base name of a variant: gpt-5 covers gpt-5-high.
func listsModel(models []string, modelName string) bool {
	return slices.Contains(models, modelName) || slices.Contains(models, ratio_setting.RoutingMatchModelName(modelName))
}

// IsBalanceOnlyModel reports whether a model is kept out of subscriptions: by
// the administrator, or because the Midjourney proxy cannot hold a
// subscription reservation.
func IsBalanceOnlyModel(modelName string) bool {
	return strings.HasPrefix(modelName, "mj_") || modelName == "swap_face" ||
		listsModel(operation_setting.GetSubscriptionSetting().BalanceOnlyModels, modelName)
}

// SubscriptionEligibleModels returns the enabled models that may consume
// subscription quota.
func SubscriptionEligibleModels(db *gorm.DB) ([]string, error) {
	var models []string
	if err := db.Table("abilities").Where("enabled = ?", true).Distinct("model").Order("model").Pluck("model", &models).Error; err != nil {
		return nil, err
	}
	return slices.DeleteFunc(models, IsBalanceOnlyModel), nil
}

// terms reads the models inside the transaction that sells the plan: a second
// connection could deadlock with it when the pool is small.
func (p *SubscriptionPlan) terms(tx *gorm.DB) (SubscriptionTerms, error) {
	// The named models count even while their channels are down: the purchase
	// outlasts an outage.
	models := slices.DeleteFunc(slices.Clone(p.Models), IsBalanceOnlyModel)
	if p.AllModels {
		var err error
		if models, err = SubscriptionEligibleModels(tx); err != nil {
			return SubscriptionTerms{}, err
		}
	}
	return SubscriptionTerms{
		Version:          subscriptionTermsVersion,
		Title:            p.Title,
		LevelRank:        p.LevelRank,
		Window5hQuota:    p.Window5hQuota,
		WindowWeekQuota:  p.WindowWeekQuota,
		WindowMonthQuota: p.WindowMonthQuota,
		MaxConcurrency:   p.MaxConcurrency,
		Rpm:              p.Rpm,
		AllModels:        p.AllModels,
		Models:           models,
	}, nil
}

// monthWindowStart returns the start of the month window that contains now.
func monthWindowStart(anchor, now int64) int64 {
	start := time.Unix(anchor, 0)
	current := time.Unix(now, 0)
	months := (current.Year()-start.Year())*12 + int(current.Month()) - int(start.Month())
	for months > 0 && addMonths(start, months).Unix() > now {
		months--
	}
	return addMonths(start, max(months, 0)).Unix()
}

// roll moves the windows and the purchased periods to now. The 5-hour window
// restarts with the next request, so here it only ends.
func (s *UserSubscription) roll(now int64) {
	for index := range s.PaidPeriods {
		period := &s.PaidPeriods[index]
		if period.Terms != nil && period.Start <= now {
			s.Terms, period.Terms = *period.Terms, nil
		}
	}
	if s.Window5hStart > 0 && now >= s.Window5hStart+quotaWindow5hSeconds {
		s.Window5hStart, s.Window5hUsed = 0, 0
	}
	weekStart := s.StartTime
	if now > s.StartTime {
		weekStart += (now - s.StartTime) / quotaWindowWeekSeconds * quotaWindowWeekSeconds
	}
	if s.WindowWeekStart != weekStart {
		s.WindowWeekStart, s.WindowWeekUsed = weekStart, 0
	}
	if monthStart := monthWindowStart(s.StartTime, now); s.WindowMonthStart != monthStart {
		s.WindowMonthStart, s.WindowMonthUsed = monthStart, 0
	}
}

// Windows returns the three windows as they are at now.
func (s UserSubscription) Windows(now int64) []QuotaWindowState {
	s.PaidPeriods = slices.Clone(s.PaidPeriods)
	s.roll(now)
	states := make([]QuotaWindowState, 0, len(QuotaWindows))
	for _, key := range QuotaWindows {
		state := QuotaWindowState{Key: key, Limit: s.Terms.Limit(key)}
		switch key {
		case QuotaWindow5h:
			state.Used, state.StartAt = s.Window5hUsed, s.Window5hStart
			if s.Window5hStart > 0 {
				state.ResetAt = s.Window5hStart + quotaWindow5hSeconds
			}
		case QuotaWindowWeek:
			state.Used, state.StartAt = s.WindowWeekUsed, s.WindowWeekStart
			state.ResetAt = s.WindowWeekStart + quotaWindowWeekSeconds
		default:
			state.Used, state.StartAt = s.WindowMonthUsed, s.WindowMonthStart
			state.ResetAt = addMonths(time.Unix(s.WindowMonthStart, 0), 1).Unix()
		}
		if state.Limit > 0 {
			state.Ratio = float64(state.Used) / float64(state.Limit)
		}
		states = append(states, state)
	}
	return states
}

// ExhaustedWindow returns the window that refuses a request because it is used
// up. When several refuse, it is the one that resets last: waiting for an
// earlier reset would not help. An estimate larger than what is left does not
// refuse, amount only counts for the total quota of older plans.
func (s *UserSubscription) ExhaustedWindow(amount, now int64) *QuotaWindowState {
	var exhausted *QuotaWindowState
	for _, state := range s.Windows(now) {
		if state.Limit > 0 && state.Used >= state.Limit && (exhausted == nil || state.ResetAt > exhausted.ResetAt) {
			exhausted = &state
		}
	}
	// A plan from before the windows may have one total quota instead.
	resetDue := s.NextResetTime > 0 && s.NextResetTime <= now
	if exhausted == nil && s.AmountTotal > 0 && !resetDue && s.AmountTotal-s.AmountUsed < amount {
		resetAt := s.NextResetTime
		if resetAt == 0 {
			resetAt = s.EndTime
		}
		return &QuotaWindowState{Key: QuotaWindowMonth, Limit: s.AmountTotal, Used: s.AmountUsed, Ratio: float64(s.AmountUsed) / float64(s.AmountTotal), ResetAt: resetAt}
	}
	return exhausted
}

// addUsage counts delta in every window. A refund of quota that was reserved
// before a window started does not lower that window.
func (s *UserSubscription) addUsage(delta, reservedAt, now int64) []QuotaWindowAlert {
	s.roll(now)
	if delta > 0 && s.Window5hStart == 0 {
		s.Window5hStart = now
	}
	for _, window := range []struct {
		used  *int64
		start int64
	}{{&s.Window5hUsed, s.Window5hStart}, {&s.WindowWeekUsed, s.WindowWeekStart}, {&s.WindowMonthUsed, s.WindowMonthStart}} {
		if delta >= 0 || reservedAt >= window.start {
			*window.used = max(saturatingAdd(*window.used, delta), 0)
		}
	}
	s.LifetimeUsed = max(saturatingAdd(s.LifetimeUsed, delta), 0)
	if delta <= 0 {
		return nil
	}
	return s.newAlerts(now)
}

func saturatingAdd(value, delta int64) int64 {
	sum := value + delta
	if delta > 0 && sum < value {
		return 1<<63 - 1
	}
	return sum
}

func (s *UserSubscription) newAlerts(now int64) []QuotaWindowAlert {
	var alerts []QuotaWindowAlert
	for _, state := range s.Windows(now) {
		percent := 0
		if state.Ratio >= 1 {
			percent = 100
		} else if state.Ratio >= 0.8 {
			percent = 80
		}
		seen := s.Alerts[state.Key]
		if percent == 0 || seen.Start == state.StartAt && seen.Percent >= percent {
			continue
		}
		if s.Alerts == nil {
			s.Alerts = map[string]QuotaAlertMark{}
		}
		s.Alerts[state.Key] = QuotaAlertMark{Start: state.StartAt, Percent: percent}
		alerts = append(alerts, QuotaWindowAlert{UserId: s.UserId, SubscriptionId: s.Id, PlanTitle: s.Terms.Title, Percent: percent, Window: state})
	}
	return alerts
}

// QuotaAlertMark remembers the last alert of a window instance.
type QuotaAlertMark struct {
	Start   int64 `json:"start"`
	Percent int   `json:"percent"`
}

func publishQuotaWindowAlerts(alerts []QuotaWindowAlert) {
	if OnQuotaWindowAlert == nil {
		return
	}
	for _, alert := range alerts {
		OnQuotaWindowAlert(alert)
	}
}

// currentPeriods returns the purchased periods that have not ended, the
// current one first. A subscription sold before periods were recorded counts
// as one period at the plan's price.
func (s *UserSubscription) currentPeriods(plan *SubscriptionPlan, now int64) []PaidPeriod {
	if len(s.PaidPeriods) == 0 && plan != nil {
		period := s.Period
		if period == "" {
			period = plan.legacyPeriod()
		}
		price, _ := plan.PriceOf(period)
		s.Period = period
		s.PaidPeriods = []PaidPeriod{{Start: s.StartTime, End: s.EndTime, Period: period, PlanId: s.PlanId, Price: price, Paid: s.PaidTotal}}
	}
	periods := make([]PaidPeriod, 0, len(s.PaidPeriods))
	for _, period := range s.PaidPeriods {
		if period.End > now {
			periods = append(periods, period)
		}
	}
	return periods
}

// GetActiveUserSubscription returns the subscription in force, or nil. A user
// has at most one; of several older ones the highest level counts.
func GetActiveUserSubscription(userId int) (*UserSubscription, error) {
	return activeUserSubscriptionTx(DB, userId, common.GetTimestamp())
}

// lockSubscriberTx makes the changes of a user's subscription run one after the
// other. It takes the user first and then the subscriptions, everywhere.
func lockSubscriberTx(tx *gorm.DB, userId int) error {
	var user User
	if err := lockForUpdate(tx).Select("id").Where("id = ?", userId).First(&user).Error; err != nil {
		return err
	}
	var ids []int
	return lockForUpdate(tx).Model(&UserSubscription{}).Where("user_id = ?", userId).Order("id").Pluck("id", &ids).Error
}

func activeUserSubscriptionTx(tx *gorm.DB, userId int, now int64) (*UserSubscription, error) {
	if userId <= 0 {
		return nil, errors.New("invalid userId")
	}
	var subs []UserSubscription
	if err := tx.Where("user_id = ? AND status = ? AND end_time > ?", userId, "active", now).
		Order("end_time desc, id desc").Find(&subs).Error; err != nil {
		return nil, err
	}
	if len(subs) == 0 {
		return nil, nil
	}
	for index := range subs {
		subs[index].roll(now)
	}
	best := &subs[0]
	for index := range subs {
		if subs[index].Terms.LevelRank > best.Terms.LevelRank {
			best = &subs[index]
		}
	}
	return best, nil
}

// UpdateActiveUserSubscription changes the user's subscription under the row
// lock and saves it. It fails when the user has none.
func UpdateActiveUserSubscription(userId int, change func(sub *UserSubscription, now int64) error) error {
	now := GetDBTimestamp()
	return DB.Transaction(func(tx *gorm.DB) error {
		sub, err := activeUserSubscriptionTx(lockForUpdate(tx), userId, now)
		if err != nil {
			return err
		}
		if sub == nil {
			return common.NewMessage("This user has no active subscription")
		}
		if err := change(sub, now); err != nil {
			return err
		}
		return tx.Save(sub).Error
	})
}

// ResetWindows clears the usage of the given windows. Week and month keep
// their schedule; the 5-hour window restarts with the next request.
func (s *UserSubscription) ResetWindows(windows []string, now int64) {
	s.roll(now)
	for _, window := range windows {
		switch window {
		case QuotaWindow5h:
			s.Window5hStart, s.Window5hUsed = 0, 0
		case QuotaWindowWeek:
			s.WindowWeekUsed = 0
		case QuotaWindowMonth:
			s.WindowMonthUsed = 0
		}
		delete(s.Alerts, window)
	}
}

// Extend moves the end of the subscription by whole days, as a free
// extension of the last purchased period.
func (s *UserSubscription) Extend(days int) {
	seconds := int64(days) * 24 * 60 * 60
	s.EndTime += seconds
	if count := len(s.PaidPeriods); count > 0 {
		s.PaidPeriods[count-1].End += seconds
	}
}

func money(value float64) decimal.Decimal { return decimal.NewFromFloat(value).Round(2) }

// ListExpiringSubscriptions returns the active subscriptions that end in the
// given time range.
func ListExpiringSubscriptions(from, to int64) ([]UserSubscription, error) {
	var subs []UserSubscription
	err := DB.Where("status = ? AND end_time > ? AND end_time <= ?", "active", from, to).Order("end_time asc").Find(&subs).Error
	return subs, err
}

// MarkExpiryReminder claims a reminder so that one node sends it.
func MarkExpiryReminder(sub UserSubscription, days int) (bool, error) {
	result := DB.Model(&UserSubscription{}).
		Where("id = ? AND end_time = ? AND reminded_days = ? AND reminded_end = ?", sub.Id, sub.EndTime, sub.RemindedDays, sub.RemindedEnd).
		UpdateColumns(map[string]any{"reminded_days": days, "reminded_end": sub.EndTime})
	return result.RowsAffected == 1, result.Error
}

// Amortized returns the part of what was paid for the period that falls
// between from and to. A subscription that was stopped early earned the rest
// of its price when it ended.
func (p PaidPeriod) Amortized(from, to, subscriptionEnd int64) float64 {
	end := min(p.End, subscriptionEnd)
	if p.Paid <= 0 || end <= p.Start {
		return 0
	}
	overlap := min(end, to) - max(p.Start, from)
	if overlap <= 0 {
		return 0
	}
	return p.Paid * float64(overlap) / float64(end-p.Start)
}

// CurrentPeriod returns the purchased period in force at now, or nil.
func (s *UserSubscription) CurrentPeriod(now int64) *PaidPeriod {
	for index := range s.PaidPeriods {
		if period := &s.PaidPeriods[index]; period.Start <= now && period.End > now {
			return period
		}
	}
	return nil
}

// BillingPeriodMonths returns the length of a billing period.
func BillingPeriodMonths(period string) int { return billingPeriodMonths(period) }
