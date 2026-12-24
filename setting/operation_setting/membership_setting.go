package operation_setting

import (
	"math"
	"slices"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/config"
)

// PeriodPrice is the USD price of one billing period (month, quarter, year).
type PeriodPrice struct {
	Price   float64 `json:"price"`
	Enabled bool    `json:"enabled"`
}

// VipText is the VIP content in one language other than the default one.
type VipText struct {
	Name        string `json:"name,omitempty"`
	Description string `json:"description,omitempty"`
}

// VipDiscount is what a VIP member pays for a model from the balance, as a
// factor of the pay-as-you-go price: 0.8 is 20% off.
type VipDiscount struct {
	Model string  `json:"model"`
	Ratio float64 `json:"ratio"`
}

// VipSetting describes the VIP membership, a single product next to the plans.
type VipSetting struct {
	Enabled      bool                   `json:"enabled"`
	Name         string                 `json:"name"`
	Description  string                 `json:"description"`
	I18n         map[string]VipText     `json:"i18n"`
	PeriodPrices map[string]PeriodPrice `json:"period_prices"`
	Discounts    []VipDiscount          `json:"discounts"`
}

// SubscriptionSetting holds the site-wide subscription switches.
type SubscriptionSetting struct {
	// BalanceOnlyModels cannot consume subscription quota.
	BalanceOnlyModels []string `json:"balance_only_models"`
}

// RankingHeatModel configures the sample heat of one model.
type RankingHeatModel struct {
	Model         string  `json:"model"`
	BaseHeat      int64   `json:"base_heat"`
	GrowthPct     float64 `json:"growth_pct"`
	VolatilityPct float64 `json:"volatility_pct"`
}

// RankingSetting configures the sample heat merged into the public rankings.
// It never reaches the usage log, cost, commission or analytics.
type RankingSetting struct {
	Enabled bool               `json:"enabled"`
	Models  []RankingHeatModel `json:"models"`
	// Disclose tells visitors that the heat includes sample data.
	Disclose bool `json:"disclose"`
}

// InspectionSetting configures the scheduled inspection.
type InspectionSetting struct {
	Enabled   bool   `json:"enabled"`
	ChannelId int    `json:"channel_id"`
	Model     string `json:"model"`
	// RunAt is the daily start in the site's time zone, HH:MM.
	RunAt       string   `json:"run_at"`
	WindowHours int      `json:"window_hours"`
	Retention   int      `json:"retention"`
	Language    string   `json:"language"`
	Scopes      []string `json:"scopes"`
}

// LanguageSetting lists the interface languages visitors can choose.
type LanguageSetting struct {
	Enabled []string `json:"enabled"`
	Default string   `json:"default"`
}

// InterfaceLanguages are the languages the web console has translations for.
var InterfaceLanguages = []string{"zhCN", "en", "zhTW", "fr", "ru", "ja", "vi"}

// InspectionScopes are the areas an inspection can cover.
var InspectionScopes = []string{"errors", "subscriptions", "accounts", "abuse", "channels"}

var (
	vipSetting = VipSetting{
		Name: "VIP", I18n: map[string]VipText{}, Discounts: []VipDiscount{},
		PeriodPrices: map[string]PeriodPrice{},
	}
	subscriptionSetting = SubscriptionSetting{BalanceOnlyModels: []string{}}
	rankingSetting      = RankingSetting{Models: []RankingHeatModel{}, Disclose: true}
	inspectionSetting   = InspectionSetting{
		RunAt: "04:00", WindowHours: 24, Retention: 30, Language: "zh-CN", Scopes: slices.Clone(InspectionScopes),
	}
	languageSetting = LanguageSetting{Enabled: slices.Clone(InterfaceLanguages), Default: "zhCN"}
)

func init() {
	config.GlobalConfig.Register("vip_setting", &vipSetting)
	config.GlobalConfig.Register("subscription_setting", &subscriptionSetting)
	config.GlobalConfig.Register("ranking_setting", &rankingSetting)
	config.GlobalConfig.Register("inspection_setting", &inspectionSetting)
	config.GlobalConfig.Register("language_setting", &languageSetting)
}

// The getters return copies that a concurrent option reload cannot change.

func GetVipSetting() VipSetting {
	return config.Snapshot[VipSetting](config.GlobalConfig, "vip_setting")
}

func GetSubscriptionSetting() SubscriptionSetting {
	return config.Snapshot[SubscriptionSetting](config.GlobalConfig, "subscription_setting")
}

func GetRankingSetting() RankingSetting {
	return config.Snapshot[RankingSetting](config.GlobalConfig, "ranking_setting")
}

func GetInspectionSetting() InspectionSetting {
	return config.Snapshot[InspectionSetting](config.GlobalConfig, "inspection_setting")
}

func GetLanguageSetting() LanguageSetting {
	return config.Snapshot[LanguageSetting](config.GlobalConfig, "language_setting")
}

// ModelDiscount returns the VIP factor of a model, or false without one.
func (s VipSetting) ModelDiscount(modelName string) (float64, bool) {
	for _, discount := range s.Discounts {
		if discount.Model == modelName {
			return discount.Ratio, ValidModelRatio(discount.Ratio)
		}
	}
	return 0, false
}

// ValidModelRatio bounds the factor an administrator can put on a balance
// charge, so that it can neither turn a charge into a credit nor overflow it.
func ValidModelRatio(ratio float64) bool {
	return !math.IsNaN(ratio) && ratio >= 0.01 && ratio <= 100
}

// ValidatePeriodPrices checks administrator-entered prices.
func ValidatePeriodPrices(prices map[string]PeriodPrice, periods []string) error {
	for period, price := range prices {
		if !slices.Contains(periods, period) {
			return common.NewMessage("Invalid billing period")
		}
		if math.IsNaN(price.Price) || price.Price < 0 || price.Price > 9999 {
			return common.NewMessage("Prices must be between 0 and 9999")
		}
	}
	return nil
}

// ValidateLanguageOption checks one language_setting option before it is
// saved. Other keys pass.
func ValidateLanguageOption(key, value string) error {
	switch key {
	case "language_setting.enabled":
		var languages []string
		if err := common.UnmarshalJsonStr(value, &languages); err != nil {
			return common.NewMessage("Invalid parameters")
		}
		for _, language := range languages {
			if !slices.Contains(InterfaceLanguages, language) {
				return common.NewMessage("Unsupported language: {{language}}", map[string]any{"language": language})
			}
		}
		if !slices.Contains(languages, "zhCN") {
			return common.NewMessage("Simplified Chinese must stay enabled")
		}
	case "language_setting.default":
		if !slices.Contains(InterfaceLanguages, value) {
			return common.NewMessage("Unsupported language: {{language}}", map[string]any{"language": value})
		}
	}
	return nil
}
