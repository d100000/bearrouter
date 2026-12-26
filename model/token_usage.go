package model

import (
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	// TokenUsageDays is the longest period shown for an API key, today included.
	TokenUsageDays = 30
	// Usage of keys is kept a little longer than it is shown.
	tokenUsageRetentionDays = TokenUsageDays + 5
)

// TokenUsageDay is what the requests of one API key were charged on one day,
// in quota units.
type TokenUsageDay struct {
	Id       int    `json:"-"`
	TokenId  int    `json:"-" gorm:"uniqueIndex:idx_token_usage_day,priority:1"`
	Day      string `json:"-" gorm:"type:varchar(10);uniqueIndex:idx_token_usage_day,priority:2;index"`
	UserId   int    `json:"-" gorm:"index"`
	Requests int64  `json:"-" gorm:"type:bigint;not null;default:0"`
	Quota    int64  `json:"-" gorm:"type:bigint;not null;default:0"`
}

// TokenUsage is the current use of one API key. Rpm counts the requests that
// finished in the last minute, like the usage log does.
type TokenUsage struct {
	TokenId    int   `json:"token_id"`
	Rpm        int64 `json:"rpm"`
	QuotaToday int64 `json:"quota_today"`
	Quota30d   int64 `json:"quota_30d" gorm:"column:quota_30d"`
}

type tokenUsageKey struct {
	tokenId int
	day     string
}

func upsertTokenUsage(tx *gorm.DB, row *TokenUsageDay) error {
	return tx.Clauses(clause.OnConflict{
		Columns:   []clause.Column{{Name: "token_id"}, {Name: "day"}},
		DoUpdates: usageAdditions("token_usage_days", map[string]any{"requests": row.Requests, "quota": row.Quota}, nil),
	}).Create(row).Error
}

// GetTokenUsage returns the use of the given API keys of a user. Keys that
// belong to someone else are left out.
func GetTokenUsage(userId int, tokenIds []int) ([]TokenUsage, error) {
	usage := []TokenUsage{}
	if userId <= 0 || len(tokenIds) == 0 {
		return usage, nil
	}
	var owned []int
	if err := DB.Model(&Token{}).Where("user_id = ? AND id IN ?", userId, tokenIds).Order("id").Pluck("id", &owned).Error; err != nil {
		return nil, err
	}
	if len(owned) == 0 {
		return usage, nil
	}

	now := common.GetTimestamp()
	today := UsageDay(now)
	var days []TokenUsage
	if err := DB.Model(&TokenUsageDay{}).
		Select("token_id, SUM(CASE WHEN day = ? THEN quota ELSE 0 END) AS quota_today, SUM(quota) AS quota_30d", today).
		Where("token_id IN ? AND day >= ? AND day <= ?", owned, UsageDay(UsageDayStart(now, TokenUsageDays-1)), today).
		Group("token_id").Scan(&days).Error; err != nil {
		return nil, err
	}
	var rates []TokenUsage
	if err := LOG_DB.Model(&Log{}).Select("token_id, COUNT(*) AS rpm").
		Where("user_id = ? AND type = ? AND created_at >= ? AND token_id IN ?", userId, LogTypeConsume, now-60, owned).
		Group("token_id").Scan(&rates).Error; err != nil {
		return nil, err
	}

	byToken := make(map[int]TokenUsage, len(owned))
	for _, row := range days {
		byToken[row.TokenId] = row
	}
	for _, row := range rates {
		current := byToken[row.TokenId]
		current.Rpm = row.Rpm
		byToken[row.TokenId] = current
	}
	for _, id := range owned {
		row := byToken[id]
		row.TokenId = id
		usage = append(usage, row)
	}
	return usage, nil
}

// StartTokenUsageBackfill fills the usage of API keys from the usage log once,
// on the first start of a version that records it. It must run before the
// first flush of daily usage: requests from then on are counted as they come.
func StartTokenUsageBackfill() {
	var recorded TokenUsageDay
	result := DB.Select("id").Limit(1).Find(&recorded)
	if result.Error != nil {
		common.SysError(common.LogText("failed to read the usage of API keys: %s", result.Error.Error()))
		return
	}
	if result.RowsAffected > 0 {
		return
	}
	until := common.GetTimestamp()
	go func() {
		if err := backfillTokenUsage(until); err != nil {
			common.SysError(common.LogText("failed to fill the usage of API keys from the usage log: %s", err.Error()))
		}
	}()
}

// backfillTokenUsage adds the logged usage before until. Reading one day at a
// time keeps each query on the time index of the log.
func backfillTokenUsage(until int64) error {
	var rows []TokenUsageDay
	for daysAgo := range TokenUsageDays {
		from, to := UsageDayStart(until, daysAgo), until
		if daysAgo > 0 {
			to = UsageDayStart(until, daysAgo-1)
		}
		var day []TokenUsageDay
		if err := LOG_DB.Model(&Log{}).
			Select("token_id, user_id, SUM(CASE WHEN type = ? THEN 1 ELSE 0 END) AS requests, SUM(CASE WHEN type = ? THEN quota ELSE -quota END) AS quota", LogTypeConsume, LogTypeConsume).
			Where("created_at >= ? AND created_at < ? AND type IN ? AND token_id > 0", from, to, []int{LogTypeConsume, LogTypeRefund}).
			Group("token_id, user_id").Scan(&day).Error; err != nil {
			return err
		}
		for index := range day {
			day[index].Day = UsageDay(from)
		}
		rows = append(rows, day...)
	}
	if len(rows) == 0 {
		return nil
	}
	return DB.Transaction(func(tx *gorm.DB) error {
		// Another node may have filled the usage in the meantime.
		var filled int64
		if err := tx.Model(&TokenUsageDay{}).Where("day < ?", UsageDay(until)).Limit(1).Count(&filled).Error; err != nil || filled > 0 {
			return err
		}
		for index := range rows {
			if err := upsertTokenUsage(tx, &rows[index]); err != nil {
				return err
			}
		}
		return nil
	})
}

func cleanupTokenUsage(now int64) error {
	cutoff := time.Unix(now, 0).AddDate(0, 0, -tokenUsageRetentionDays).Format(time.DateOnly)
	return DB.Where("day < ?", cutoff).Delete(&TokenUsageDay{}).Error
}
