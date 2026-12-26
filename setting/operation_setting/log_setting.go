package operation_setting

import (
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/config"
)

const (
	LogMaxRangeDaysOptionKey    = "log_setting.max_range_days"
	LogRetentionMonthsOptionKey = "log_setting.retention_months"

	maxLogRetentionMonths = 120
)

// LogSetting limits how far regular users can reach into usage logs and how
// long the logs of requests are kept.
type LogSetting struct {
	// UserExportEnabled lets regular users export their own usage logs.
	// Administrators can always export.
	UserExportEnabled bool `json:"user_export_enabled"`
	// MaxRangeDays is the longest time range a user can search in their logs
	// and dashboard, and the longest range any export can cover.
	MaxRangeDays int `json:"max_range_days"`
	// RetentionMonths is how long the logs of requests are kept; a daily task
	// deletes older ones. 0 keeps them for good.
	RetentionMonths int `json:"retention_months"`
}

var logSetting = LogSetting{
	UserExportEnabled: true,
	MaxRangeDays:      365,
	RetentionMonths:   3,
}

func init() {
	config.GlobalConfig.Register("log_setting", &logSetting)
}

func GetLogSetting() *LogSetting {
	return &logSetting
}

func (s *LogSetting) MaxRangeSeconds() int64 {
	return int64(max(s.MaxRangeDays, 1)) * 24 * 60 * 60
}

func ValidateLogMaxRangeDays(value string) error {
	days, err := strconv.Atoi(value)
	if err != nil || days < 1 {
		return common.NewMessage("The longest log time range must be at least 1 day")
	}
	return nil
}

func ValidateLogRetentionMonths(value string) error {
	months, err := strconv.Atoi(value)
	if err != nil || months < 0 || months > maxLogRetentionMonths {
		return common.NewMessage("Request logs can be kept for 0 to {{max}} months", map[string]any{"max": maxLogRetentionMonths})
	}
	return nil
}
