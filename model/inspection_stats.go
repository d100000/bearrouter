package model

import (
	"strconv"

	"gorm.io/gorm"
)

// ErrorShare is how many requests of a model or channel failed.
type ErrorShare struct {
	ModelName string `json:"model,omitempty"`
	ChannelId int    `json:"channel_id,omitempty"`
	Requests  int64  `json:"requests"`
	Errors    int64  `json:"errors"`
}

// CountRequestErrors counts the requests and failures of a time range, grouped
// by model_name, by channel_id or, with an empty column, as a whole.
func CountRequestErrors(from, to int64, column string) ([]ErrorShare, error) {
	selected := "SUM(CASE WHEN type = " + strconv.Itoa(LogTypeError) + " THEN 1 ELSE 0 END) AS errors, COUNT(*) AS requests"
	query := LOG_DB.Model(&Log{}).Where("created_at >= ? AND created_at < ? AND type IN ?", from, to, []int{LogTypeConsume, LogTypeError})
	if column != "" {
		selected = column + ", " + selected
		query = query.Group(column)
	}
	var rows []ErrorShare
	err := query.Select(selected).Scan(&rows).Error
	return rows, err
}

// ErrorSample is one failure message and how often it occurred.
type ErrorSample struct {
	ModelName string `json:"model"`
	ChannelId int    `json:"channel_id"`
	Content   string `json:"content"`
}

// RecentErrorSamples returns the newest failures of a time range.
func RecentErrorSamples(from, to int64, limit int) ([]ErrorSample, error) {
	var rows []ErrorSample
	err := LOG_DB.Model(&Log{}).Select("model_name, channel_id, content").
		Where("created_at >= ? AND created_at < ? AND type = ?", from, to, LogTypeError).
		Order("id desc").Limit(limit).Scan(&rows).Error
	return rows, err
}

// UserAddressCount is the number of addresses a user signed in from.
type UserAddressCount struct {
	UserId    int   `json:"user_id"`
	Addresses int64 `json:"addresses"`
}

// UsersWithManyLoginAddresses lists users who signed in from at least that
// many addresses in a time range.
func UsersWithManyLoginAddresses(from, to int64, atLeast, limit int) ([]UserAddressCount, error) {
	var rows []UserAddressCount
	err := LOG_DB.Model(&Log{}).Select("user_id, COUNT(DISTINCT ip) AS addresses").
		Where("created_at >= ? AND created_at < ? AND type = ? AND ip <> ''", from, to, LogTypeLogin).
		Group("user_id").Having("COUNT(DISTINCT ip) >= ?", atLeast).Order("addresses desc").Limit(limit).Scan(&rows).Error
	return rows, err
}

// CountAddressesWithErrors counts client addresses with at least that many
// failures in a time range, a sign of probing.
func CountAddressesWithErrors(from, to int64, atLeast int) (int, error) {
	var addresses []string
	err := LOG_DB.Model(&Log{}).Select("ip").
		Where("created_at >= ? AND created_at < ? AND type = ? AND ip <> ''", from, to, LogTypeError).
		Group("ip").Having("COUNT(*) >= ?", atLeast).Limit(1000).Pluck("ip", &addresses).Error
	return len(addresses), err
}

// CountAuthCooldownsBetween counts the sign-in cooldowns started in a range.
func CountAuthCooldownsBetween(from, to int64) (int64, error) {
	var total int64
	err := DB.Model(&AuthCooldownRecord{}).Where("started_at >= ? AND started_at < ?", from, to).Count(&total).Error
	return total, err
}

// CountRegistrationsBetween counts the accounts created in a range.
func CountRegistrationsBetween(from, to int64) (int64, error) {
	var total int64
	err := DB.Model(&User{}).Where("created_at >= ? AND created_at < ?", from, to).Count(&total).Error
	return total, err
}

// ListInspectionChannels returns the channels without their keys.
func ListInspectionChannels() ([]Channel, error) {
	var channels []Channel
	err := DB.Omit("key").Order("id asc").Find(&channels).Error
	return channels, err
}

// CountSingleChannelModels counts the models that only one enabled channel
// serves, and all enabled models.
func CountSingleChannelModels() (single, total int, err error) {
	var rows []struct {
		Model    string
		Channels int
	}
	if err := DB.Model(&Ability{}).Select("model, COUNT(DISTINCT channel_id) AS channels").
		Where("enabled = ?", true).Group("model").Scan(&rows).Error; err != nil {
		return 0, 0, err
	}
	for _, row := range rows {
		if row.Channels == 1 {
			single++
		}
	}
	return single, len(rows), nil
}

// LastScheduledInspection returns the start of the newest scheduled run. The
// task remembers a run whose report was deleted, and the report one whose task
// was.
func LastScheduledInspection() (int64, error) {
	last := int64(0)
	for _, query := range []*gorm.DB{
		DB.Model(&SystemTask{}).Select("created_at").Where("type = ? AND payload LIKE ?", SystemTaskTypeInspection, `%"schedule"%`),
		DB.Model(&InspectionReport{}).Select("started_at").Where("trigger_kind = ?", "schedule"),
	} {
		var starts []int64
		if err := query.Order("id desc").Limit(1).Scan(&starts).Error; err != nil {
			return 0, err
		}
		if len(starts) > 0 {
			last = max(last, starts[0])
		}
	}
	return last, nil
}

// VipWalletQuotaSince returns what each user spent from the balance since a day.
func VipWalletQuotaSince(userIds []int, day string) (map[int]int64, error) {
	var rows []struct {
		UserId int
		Quota  int64
	}
	if len(userIds) > 0 {
		if err := DB.Model(&SubscriptionUsageDay{}).Select("user_id, SUM(wallet_quota) AS quota").
			Where("user_id IN ? AND day >= ?", userIds, day).Group("user_id").Scan(&rows).Error; err != nil {
			return nil, err
		}
	}
	spent := make(map[int]int64, len(rows))
	for _, row := range rows {
		spent[row.UserId] = row.Quota
	}
	return spent, nil
}
