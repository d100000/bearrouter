package model

import (
	"cmp"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	usageSourceKey = "key"
	usageSourceIP  = "ip"

	usageFlushInterval = 5 * time.Second
	// UsageRetentionMonths is how long daily usage is kept.
	UsageRetentionMonths = 13

	UsageBillingSubscription = "subscription"
	UsageBillingWallet       = "wallet"
)

// SubscriptionUsageDay is one user's usage of one day, kept so that curves and
// analytics never scan the request log. Quota is what the user was charged and
// cost what the upstream charged, both in quota units.
type SubscriptionUsageDay struct {
	Id              int     `json:"-"`
	UserId          int     `json:"-" gorm:"uniqueIndex:idx_usage_day_user,priority:1"`
	Day             string  `json:"day" gorm:"type:varchar(10);uniqueIndex:idx_usage_day_user,priority:2;index"`
	Requests        int64   `json:"requests" gorm:"type:bigint;not null;default:0"`
	SubQuota        int64   `json:"subscription_quota" gorm:"type:bigint;not null;default:0"`
	WalletQuota     int64   `json:"wallet_quota" gorm:"type:bigint;not null;default:0"`
	SubCost         float64 `json:"-" gorm:"not null;default:0"`
	WalletCost      float64 `json:"-" gorm:"not null;default:0"`
	RateLimited     int64   `json:"-" gorm:"type:bigint;not null;default:0"`
	Blocked         int64   `json:"-" gorm:"type:bigint;not null;default:0"`
	Hits5h          int64   `json:"-" gorm:"column:hits_5h;type:bigint;not null;default:0"`
	HitsWeek        int64   `json:"-" gorm:"type:bigint;not null;default:0"`
	HitsMonth       int64   `json:"-" gorm:"type:bigint;not null;default:0"`
	PeakConcurrency int     `json:"-" gorm:"type:int;not null;default:0"`
	LastRequestAt   int64   `json:"-" gorm:"type:bigint;not null;default:0"`
}

// UsageFact splits the daily usage by plan, funding source, model and channel.
type UsageFact struct {
	Id        int     `json:"-"`
	Day       string  `json:"day" gorm:"type:varchar(10);uniqueIndex:idx_usage_fact,priority:1"`
	UserId    int     `json:"user_id" gorm:"uniqueIndex:idx_usage_fact,priority:2;index"`
	PlanId    int     `json:"plan_id" gorm:"uniqueIndex:idx_usage_fact,priority:3"`
	Source    string  `json:"source" gorm:"type:varchar(16);uniqueIndex:idx_usage_fact,priority:4"`
	ModelName string  `json:"model" gorm:"type:varchar(191);uniqueIndex:idx_usage_fact,priority:5"`
	ChannelId int     `json:"channel_id" gorm:"uniqueIndex:idx_usage_fact,priority:6"`
	Requests  int64   `json:"requests" gorm:"type:bigint;not null;default:0"`
	Quota     int64   `json:"quota" gorm:"type:bigint;not null;default:0"`
	Cost      float64 `json:"cost" gorm:"not null;default:0"`
	// CostUnknown counts requests whose upstream cost could not be computed.
	CostUnknown int64 `json:"cost_unknown" gorm:"type:bigint;not null;default:0"`
}

// UsageSource records which keys and addresses a user called from on a day.
// Addresses are stored as a hash: only their number matters.
type UsageSource struct {
	Id     int    `json:"-"`
	Day    string `json:"-" gorm:"type:varchar(10);uniqueIndex:idx_usage_source,priority:1"`
	UserId int    `json:"-" gorm:"uniqueIndex:idx_usage_source,priority:2;index"`
	Kind   string `json:"-" gorm:"type:varchar(8);uniqueIndex:idx_usage_source,priority:3"`
	Value  string `json:"-" gorm:"type:varchar(64);uniqueIndex:idx_usage_source,priority:4"`
}

// UsageRecord is the usage one request adds. Requests is 0 for a later
// correction of a request that was already counted.
type UsageRecord struct {
	At          int64
	UserId      int
	PlanId      int
	Source      string
	ModelName   string
	ChannelId   int
	Requests    int64
	Quota       int64
	Cost        float64
	CostUnknown int64
	TokenId     int
	ClientIP    string
}

type usageDayKey struct {
	userId int
	day    string
}

var usageBuffer = struct {
	sync.Mutex
	days    map[usageDayKey]*SubscriptionUsageDay
	tokens  map[tokenUsageKey]*TokenUsageDay
	facts   map[UsageFact]*UsageFact
	sources map[UsageSource]struct{}
	flush   sync.Mutex
}{
	days:    map[usageDayKey]*SubscriptionUsageDay{},
	tokens:  map[tokenUsageKey]*TokenUsageDay{},
	facts:   map[UsageFact]*UsageFact{},
	sources: map[UsageSource]struct{}{},
}

// UsageDay formats a time as the day its usage is counted in.
func UsageDay(at int64) string { return time.Unix(at, 0).Format(time.DateOnly) }

// UsageDayStart returns the first second of the day that is daysAgo before now.
func UsageDayStart(now int64, daysAgo int) int64 {
	t := time.Unix(now, 0)
	return time.Date(t.Year(), t.Month(), t.Day()-daysAgo, 0, 0, 0, 0, t.Location()).Unix()
}

func bufferedUsageDay(userId int, at int64) *SubscriptionUsageDay {
	key := usageDayKey{userId, UsageDay(at)}
	row := usageBuffer.days[key]
	if row == nil {
		row = &SubscriptionUsageDay{UserId: userId, Day: key.day}
		usageBuffer.days[key] = row
	}
	return row
}

// RecordUsage adds a request to the daily usage.
func RecordUsage(record UsageRecord) {
	if record.UserId <= 0 {
		return
	}
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	day := bufferedUsageDay(record.UserId, record.At)
	day.Requests += record.Requests
	if record.Source == UsageBillingSubscription {
		day.SubQuota += record.Quota
		day.SubCost += record.Cost
	} else {
		day.WalletQuota += record.Quota
		day.WalletCost += record.Cost
	}
	day.LastRequestAt = max(day.LastRequestAt, record.At)

	key := UsageFact{Day: day.Day, UserId: record.UserId, PlanId: record.PlanId, Source: record.Source, ModelName: truncateRunes(record.ModelName, 191), ChannelId: record.ChannelId}
	fact := usageBuffer.facts[key]
	if fact == nil {
		fact = &UsageFact{}
		*fact = key
		usageBuffer.facts[key] = fact
	}
	fact.Requests += record.Requests
	fact.Quota += record.Quota
	fact.Cost += record.Cost
	fact.CostUnknown += record.CostUnknown

	if record.TokenId > 0 {
		tokenKey := tokenUsageKey{record.TokenId, day.Day}
		token := usageBuffer.tokens[tokenKey]
		if token == nil {
			token = &TokenUsageDay{TokenId: record.TokenId, Day: day.Day, UserId: record.UserId}
			usageBuffer.tokens[tokenKey] = token
		}
		token.Requests += record.Requests
		token.Quota += record.Quota
	}
	// A later correction is no new use of the key.
	if record.TokenId > 0 && record.Requests > 0 {
		usageBuffer.sources[UsageSource{Day: day.Day, UserId: record.UserId, Kind: usageSourceKey, Value: fmt.Sprint(record.TokenId)}] = struct{}{}
	}
	if record.ClientIP != "" {
		sum := sha256.Sum256([]byte(record.ClientIP))
		usageBuffer.sources[UsageSource{Day: day.Day, UserId: record.UserId, Kind: usageSourceIP, Value: hex.EncodeToString(sum[:8])}] = struct{}{}
	}
}

func truncateRunes(value string, limit int) string {
	runes := []rune(value)
	if len(runes) <= limit {
		return value
	}
	return string(runes[:limit])
}

// RecordRateLimited counts a request refused for concurrency or RPM.
func RecordRateLimited(userId int) {
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	bufferedUsageDay(userId, common.GetTimestamp()).RateLimited++
}

// RecordBlockedRequest counts a request the subscription refused and the
// balance did not pay for.
func RecordBlockedRequest(userId int) {
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	bufferedUsageDay(userId, common.GetTimestamp()).Blocked++
}

// RecordWindowHit counts a window that became full.
func RecordWindowHit(userId int, window string) {
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	day := bufferedUsageDay(userId, common.GetTimestamp())
	switch window {
	case QuotaWindow5h:
		day.Hits5h++
	case QuotaWindowWeek:
		day.HitsWeek++
	case QuotaWindowMonth:
		day.HitsMonth++
	}
}

// RecordConcurrency keeps the highest number of parallel requests of a day.
func RecordConcurrency(userId, active int) {
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	day := bufferedUsageDay(userId, common.GetTimestamp())
	day.PeakConcurrency = max(day.PeakConcurrency, active)
}

// StartUsageRollup writes the buffered usage regularly.
func StartUsageRollup() {
	go func() {
		for range time.Tick(usageFlushInterval) {
			if err := FlushUsage(); err != nil {
				common.SysError(common.LogText("failed to save daily usage: %s", err.Error()))
			}
		}
	}()
}

// FlushUsage writes the buffered usage. What could not be written stays
// buffered for the next flush.
func FlushUsage() error {
	usageBuffer.flush.Lock()
	defer usageBuffer.flush.Unlock()

	usageBuffer.Lock()
	days, tokens, facts, sources := usageBuffer.days, usageBuffer.tokens, usageBuffer.facts, usageBuffer.sources
	usageBuffer.days = map[usageDayKey]*SubscriptionUsageDay{}
	usageBuffer.tokens = map[tokenUsageKey]*TokenUsageDay{}
	usageBuffer.facts = map[UsageFact]*UsageFact{}
	usageBuffer.sources = map[UsageSource]struct{}{}
	usageBuffer.Unlock()
	if len(days) == 0 && len(facts) == 0 {
		return nil
	}

	dayRows := make([]SubscriptionUsageDay, 0, len(days))
	for _, row := range days {
		dayRows = append(dayRows, *row)
	}
	// Two nodes that update the same rows in the same order cannot deadlock.
	slices.SortFunc(dayRows, func(a, b SubscriptionUsageDay) int {
		return strings.Compare(fmt.Sprintf("%s-%012d", a.Day, a.UserId), fmt.Sprintf("%s-%012d", b.Day, b.UserId))
	})
	tokenRows := make([]TokenUsageDay, 0, len(tokens))
	for _, row := range tokens {
		tokenRows = append(tokenRows, *row)
	}
	slices.SortFunc(tokenRows, func(a, b TokenUsageDay) int {
		return cmp.Or(strings.Compare(a.Day, b.Day), cmp.Compare(a.TokenId, b.TokenId))
	})
	factRows := make([]UsageFact, 0, len(facts))
	for _, row := range facts {
		factRows = append(factRows, *row)
	}
	factOrder := func(f UsageFact) string {
		return fmt.Sprintf("%s-%012d-%012d-%s-%012d-%s", f.Day, f.UserId, f.PlanId, f.Source, f.ChannelId, f.ModelName)
	}
	slices.SortFunc(factRows, func(a, b UsageFact) int { return strings.Compare(factOrder(a), factOrder(b)) })
	sourceRows := make([]UsageSource, 0, len(sources))
	for row := range sources {
		sourceRows = append(sourceRows, row)
	}

	err := DB.Transaction(func(tx *gorm.DB) error {
		for index := range dayRows {
			row := &dayRows[index]
			if err := tx.Clauses(clause.OnConflict{
				Columns: []clause.Column{{Name: "user_id"}, {Name: "day"}},
				DoUpdates: usageAdditions("subscription_usage_days", map[string]any{
					"requests": row.Requests, "sub_quota": row.SubQuota, "wallet_quota": row.WalletQuota,
					"sub_cost": row.SubCost, "wallet_cost": row.WalletCost, "rate_limited": row.RateLimited, "blocked": row.Blocked,
					"hits_5h": row.Hits5h, "hits_week": row.HitsWeek, "hits_month": row.HitsMonth,
				}, map[string]any{"peak_concurrency": row.PeakConcurrency, "last_request_at": row.LastRequestAt}),
			}).Create(row).Error; err != nil {
				return err
			}
		}
		for index := range tokenRows {
			if err := upsertTokenUsage(tx, &tokenRows[index]); err != nil {
				return err
			}
		}
		for index := range factRows {
			row := &factRows[index]
			if err := tx.Clauses(clause.OnConflict{
				Columns: []clause.Column{{Name: "day"}, {Name: "user_id"}, {Name: "plan_id"}, {Name: "source"}, {Name: "model_name"}, {Name: "channel_id"}},
				DoUpdates: usageAdditions("usage_facts", map[string]any{
					"requests": row.Requests, "quota": row.Quota, "cost": row.Cost, "cost_unknown": row.CostUnknown,
				}, nil),
			}).Create(row).Error; err != nil {
				return err
			}
		}
		if len(sourceRows) == 0 {
			return nil
		}
		return tx.Clauses(clause.OnConflict{DoNothing: true}).CreateInBatches(&sourceRows, 200).Error
	})
	if err != nil {
		restoreUsage(days, tokens, facts, sources)
	}
	return err
}

// usageAdditions updates an existing row: added columns grow by the value and
// maxima keep the larger one.
func usageAdditions(table string, added, maxima map[string]any) clause.Set {
	assignments := make(map[string]any, len(added)+len(maxima))
	for column, value := range added {
		assignments[column] = gorm.Expr(table+"."+column+" + ?", value)
	}
	for column, value := range maxima {
		assignments[column] = gorm.Expr("CASE WHEN "+table+"."+column+" < ? THEN ? ELSE "+table+"."+column+" END", value, value)
	}
	return clause.Assignments(assignments)
}

func restoreUsage(days map[usageDayKey]*SubscriptionUsageDay, tokens map[tokenUsageKey]*TokenUsageDay, facts map[UsageFact]*UsageFact, sources map[UsageSource]struct{}) {
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	for key, row := range days {
		current := usageBuffer.days[key]
		if current == nil {
			usageBuffer.days[key] = row
			continue
		}
		current.Requests += row.Requests
		current.SubQuota += row.SubQuota
		current.WalletQuota += row.WalletQuota
		current.SubCost += row.SubCost
		current.WalletCost += row.WalletCost
		current.RateLimited += row.RateLimited
		current.Blocked += row.Blocked
		current.Hits5h += row.Hits5h
		current.HitsWeek += row.HitsWeek
		current.HitsMonth += row.HitsMonth
		current.PeakConcurrency = max(current.PeakConcurrency, row.PeakConcurrency)
		current.LastRequestAt = max(current.LastRequestAt, row.LastRequestAt)
	}
	for key, row := range tokens {
		current := usageBuffer.tokens[key]
		if current == nil {
			usageBuffer.tokens[key] = row
			continue
		}
		current.Requests += row.Requests
		current.Quota += row.Quota
	}
	for key, row := range facts {
		current := usageBuffer.facts[key]
		if current == nil {
			usageBuffer.facts[key] = row
			continue
		}
		current.Requests += row.Requests
		current.Quota += row.Quota
		current.Cost += row.Cost
		current.CostUnknown += row.CostUnknown
	}
	for key := range sources {
		usageBuffer.sources[key] = struct{}{}
	}
}

// WalletQuotaUsedToday is what the user's requests took from the balance
// today, including what is still buffered on this node.
func WalletQuotaUsedToday(userId int) (int64, error) {
	now := common.GetTimestamp()
	var rows []SubscriptionUsageDay
	if err := DB.Select("wallet_quota").Where("user_id = ? AND day = ?", userId, UsageDay(now)).Limit(1).Find(&rows).Error; err != nil {
		return 0, err
	}
	used := int64(0)
	if len(rows) > 0 {
		used = rows[0].WalletQuota
	}
	usageBuffer.Lock()
	defer usageBuffer.Unlock()
	if pending := usageBuffer.days[usageDayKey{userId, UsageDay(now)}]; pending != nil {
		used += pending.WalletQuota
	}
	return used, nil
}

// GetUsageDays returns the usage of a user from fromDay to today, with an
// empty row for each day without requests.
func GetUsageDays(userId int, fromDay, toDay int64) ([]SubscriptionUsageDay, error) {
	var rows []SubscriptionUsageDay
	if err := DB.Where("user_id = ? AND day >= ? AND day <= ?", userId, UsageDay(fromDay), UsageDay(toDay)).
		Order("day asc").Find(&rows).Error; err != nil {
		return nil, err
	}
	byDay := make(map[string]SubscriptionUsageDay, len(rows))
	for _, row := range rows {
		byDay[row.Day] = row
	}
	days := []SubscriptionUsageDay{}
	for at, last := time.Unix(fromDay, 0), UsageDay(toDay); ; at = at.AddDate(0, 0, 1) {
		day := at.Format(time.DateOnly)
		if day > last {
			return days, nil
		}
		row := byDay[day]
		row.Day = day
		days = append(days, row)
	}
}

// CleanupUsage removes usage older than the retention and returns how many
// daily rows it deleted.
func CleanupUsage(now int64) (int64, error) {
	cutoff := time.Unix(now, 0).AddDate(0, -UsageRetentionMonths, 0).Format(time.DateOnly)
	result := DB.Where("day < ?", cutoff).Delete(&SubscriptionUsageDay{})
	if result.Error != nil {
		return 0, result.Error
	}
	if err := DB.Where("day < ?", cutoff).Delete(&UsageFact{}).Error; err != nil {
		return result.RowsAffected, err
	}
	if err := cleanupTokenUsage(now); err != nil {
		return result.RowsAffected, err
	}
	// The number of keys and addresses is only shown for the current month.
	return result.RowsAffected, DB.Where("day < ?", time.Unix(now, 0).AddDate(0, -2, 0).Format(time.DateOnly)).Delete(&UsageSource{}).Error
}
