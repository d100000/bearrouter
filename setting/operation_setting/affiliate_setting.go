package operation_setting

import (
	"math"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/config"
)

const (
	AffiliateBasisConsumption = "consumption"
	AffiliateBasisInvites     = "invites"
	AffiliateBasisBoth        = "both"

	maxAffiliateLevels    = 10
	maxAffiliateLevelName = 32
)

// AffiliateLevel is one inviter level. Levels are ordered lowest first.
type AffiliateLevel struct {
	// ID is what an inviter's assignment refers to, so a level can be renamed
	// or moved without changing who holds it.
	ID   int    `json:"id"`
	Name string `json:"name"`
	// Ratio is the percentage of an invitee's consumption paid to the inviter.
	Ratio float64 `json:"ratio"`
	// MinConsumed is the quota all invitees of the inviter have consumed.
	MinConsumed int64 `json:"min_consumed"`
	MinInvites  int   `json:"min_invites"`
}

// AffiliateSetting configures the commission an inviter earns from what the
// invited users consume.
type AffiliateSetting struct {
	CommissionEnabled bool `json:"commission_enabled"`
	// DefaultRatio is the percentage for an inviter without a level or a
	// ratio of their own.
	DefaultRatio       float64 `json:"default_ratio"`
	AutoUpgradeEnabled bool    `json:"auto_upgrade_enabled"`
	// UpgradeBasis selects the thresholds an automatic upgrade checks:
	// consumption, invites or both.
	UpgradeBasis string           `json:"upgrade_basis"`
	Levels       []AffiliateLevel `json:"levels"`
}

var affiliateSetting = AffiliateSetting{
	AutoUpgradeEnabled: true,
	UpgradeBasis:       AffiliateBasisConsumption,
	Levels:             []AffiliateLevel{},
}

func init() {
	config.GlobalConfig.Register("affiliate_setting", &affiliateSetting)
}

// GetAffiliateSetting returns a copy that a concurrent option reload cannot change.
func GetAffiliateSetting() AffiliateSetting {
	return config.Snapshot[AffiliateSetting](config.GlobalConfig, "affiliate_setting")
}

// AffiliateRatioBasisPoints converts a percentage to hundredths of a percent,
// limited to 0–100%.
func AffiliateRatioBasisPoints(percent float64) int {
	if math.IsNaN(percent) || percent <= 0 {
		return 0
	}
	if percent >= 100 {
		return 10000
	}
	return int(math.Round(percent * 100))
}

func validAffiliateRatio(percent float64) bool {
	return !math.IsNaN(percent) && percent >= 0 && percent <= 100
}

// ValidateAffiliateOption checks the value of one affiliate_setting option
// before it is saved. Other keys pass.
func ValidateAffiliateOption(key, value string) error {
	switch key {
	case "affiliate_setting.commission_enabled", "affiliate_setting.auto_upgrade_enabled":
		// Other spellings of true would pass the compliance check of the
		// commission switch and still be loaded as true.
		if value != "true" && value != "false" {
			return common.NewMessage("Invalid parameters")
		}
	case "affiliate_setting.default_ratio":
		ratio, err := strconv.ParseFloat(strings.TrimSpace(value), 64)
		if err != nil || !validAffiliateRatio(ratio) {
			return common.NewMessage("The commission ratio must be between 0 and 100")
		}
	case "affiliate_setting.upgrade_basis":
		if value != AffiliateBasisConsumption && value != AffiliateBasisInvites && value != AffiliateBasisBoth {
			return common.NewMessage("Invalid upgrade condition")
		}
	case "affiliate_setting.levels":
		var levels []AffiliateLevel
		if err := common.UnmarshalJsonStr(value, &levels); err != nil {
			return common.NewMessage("Invalid inviter levels format")
		}
		if len(levels) > maxAffiliateLevels {
			return common.NewMessage("Inviter levels cannot exceed {{max}} entries", map[string]any{"max": maxAffiliateLevels})
		}
		seen := map[int]bool{}
		for index, level := range levels {
			params := map[string]any{"index": index + 1}
			name := strings.TrimSpace(level.Name)
			switch {
			case level.ID <= 0 || seen[level.ID]:
				return common.NewMessage("Inviter level #{{index}} needs its own positive ID", params)
			case name == "" || utf8.RuneCountInString(name) > maxAffiliateLevelName:
				return common.NewMessage("Inviter level #{{index}} needs a name of at most 32 characters", params)
			case !validAffiliateRatio(level.Ratio):
				return common.NewMessage("The commission ratio of inviter level #{{index}} must be between 0 and 100", params)
			case level.MinConsumed < 0 || level.MinConsumed > common.MaxWalletQuota || level.MinInvites < 0:
				return common.NewMessage("The thresholds of inviter level #{{index}} are out of range", params)
			}
			seen[level.ID] = true
		}
	}
	return nil
}
