package main

import (
	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

type demoModel struct {
	Name        string `json:"name"`
	Vendor      string `json:"vendor"`
	Icon        string `json:"icon"`
	Description string `json:"description"`
	// Channels lists the serving channels by their index in channels.
	Channels []int `json:"channels"`
	// Weight is how often subscribers use the model.
	Weight int     `json:"weight"`
	Tps    float64 `json:"tps"`
	// The ratios price the invented requests; the site itself charges by the
	// expression where there is one.
	Ratio           float64 `json:"ratio"`
	CompletionRatio float64 `json:"completion_ratio"`
	CacheRatio      float64 `json:"cache_ratio"`
	BillingExpr     string  `json:"billing_expr"`
}

// models are those of bearrouter.com with their prices, as its public pricing
// API had them on 2026-12-27, and one more for the usage that only a balance
// pays for.
var models = loadModels()

func loadModels() []demoModel {
	items := []demoModel{}
	if err := common.Unmarshal(modelsJSON, &items); err != nil {
		panic(err)
	}
	return append(items, demoModel{
		Name: balanceOnly[0], Vendor: "Anthropic", Icon: "Claude.Color", Description: "演示用：仅支持余额调用的模型",
		Channels: []int{2}, Weight: 3, Tps: 48, Ratio: 2.5, CompletionRatio: 5, CacheRatio: 0.1,
	})
}

// balanceOnly models are never paid for by a subscription.
var balanceOnly = []string{"claude-opus-4-8"}

type demoChannel struct {
	name    string
	cost    float64
	balance float64
}

var channels = []demoChannel{
	{"演示渠道 · OpenAI 直连", 0.42, 386.2},
	{"演示渠道 · 综合线路", 0.28, 142.75},
	{"演示渠道 · 国产模型线路", 0.36, 58.4},
	{"演示渠道 · 备用线路", 0.31, 4.1},
}

func usd(amount float64) int64 { return int64(amount * 500000) }

func prices(month, quarter, year float64) map[string]model.PeriodPrice {
	return map[string]model.PeriodPrice{
		"month": {Price: month, Enabled: true}, "quarter": {Price: quarter, Enabled: true}, "year": {Price: year, Enabled: true},
	}
}

// monthly sells a plan by the month only and keeps the prices of the others.
func monthly(month, quarter, year float64) map[string]model.PeriodPrice {
	return map[string]model.PeriodPrice{
		"month": {Price: month, Enabled: true}, "quarter": {Price: quarter}, "year": {Price: year},
	}
}

// demoPlans are the plans bearrouter.com sold on 2026-12-27. It had no Chinese
// subtitle for Pro and Max yet; theirs are examples.
func demoPlans() []model.SubscriptionPlan {
	return []model.SubscriptionPlan{
		{
			Title: "Coding Plus", Subtitle: "轻度使用", LevelRank: 1, AllModels: true,
			PeriodPrices: monthly(4.99, 11.99, 44.99), Window5hQuota: usd(5), WindowWeekQuota: usd(19.9), WindowMonthQuota: usd(50),
			MaxConcurrency: 1, Rpm: 25, CommissionRatio: 10,
			I18n: map[string]model.PlanText{
				"en": {Subtitle: "For occasional coding", Description: "Get help with a small bug, a code explanation, or a few unit tests.\nThe plan covers up to $5 in model usage per 5-hour window, $19.90 per week, and $50 per month."},
			},
		},
		{
			Title: "Coding Pro", Subtitle: "每天都在写代码", LevelRank: 2, Recommended: true, AllModels: true,
			PeriodPrices: monthly(19.99, 49.99, 169.99), Window5hQuota: usd(20), WindowWeekQuota: usd(100), WindowMonthQuota: usd(200),
			MaxConcurrency: 2, Rpm: 35, CommissionRatio: 10,
			I18n: map[string]model.PlanText{
				"en": {Subtitle: "For everyday development", Description: "Run two requests at once, such as a code review and a test generation task.\nThe plan covers up to $20 in model usage per 5-hour window, $100 per week, and $200 per month."},
			},
		},
		{
			Title: "Coding Max", Subtitle: "多个 Agent 同时跑", LevelRank: 3, AllModels: true,
			PeriodPrices: monthly(39.99, 0, 0), Window5hQuota: usd(40), WindowWeekQuota: usd(200), WindowMonthQuota: usd(400),
			MaxConcurrency: 5, Rpm: 100, CommissionRatio: 10,
			I18n: map[string]model.PlanText{
				"en": {Subtitle: "For parallel coding workflows", Description: "Run up to five requests at once across code reviews, refactoring, and test generation.\nThe plan covers up to $40 in model usage per 5-hour window, $200 per week, and $400 per month."},
			},
		},
	}
}

var vipSetting = operation_setting.VipSetting{
	Enabled: true, Name: "VIP 会员", Description: "不想订阅？按量付费也能更便宜\n指定模型享折扣，余额调用时自动生效",
	I18n: map[string]operation_setting.VipText{
		"en":    {Name: "VIP", Description: "Prefer pay as you go? Pay less for it\nDiscounts apply automatically to balance usage"},
		"zh-TW": {Name: "VIP 會員", Description: "不想訂閱？按量付費也能更便宜\n指定模型享折扣，餘額呼叫時自動生效"},
	},
	PeriodPrices: prices(5.9, 15.9, 56.9),
	Discounts: []operation_setting.VipDiscount{
		{Model: "gpt-5.6-sol", Ratio: 0.8}, {Model: "gpt-5.6-terra", Ratio: 0.75}, {Model: "gpt-6-astra", Ratio: 0.85},
		{Model: "claude-opus-4-8", Ratio: 0.9}, {Model: "kimi-k3", Ratio: 0.8},
	},
}

var rankingHeat = []operation_setting.RankingHeatModel{
	{Model: "gpt-6-astra", BaseHeat: 92_000_000, GrowthPct: 24, VolatilityPct: 9},
	{Model: "gpt-5.6-sol", BaseHeat: 81_000_000, GrowthPct: 15, VolatilityPct: 8},
	{Model: "gpt-5.6-terra", BaseHeat: 67_000_000, GrowthPct: 31, VolatilityPct: 12},
	{Model: "glm-5.3-flash", BaseHeat: 52_000_000, GrowthPct: 12, VolatilityPct: 10},
	{Model: "deepseek-v4-pro", BaseHeat: 47_000_000, GrowthPct: -8, VolatilityPct: 11},
	{Model: "gpt-6.1-sol", BaseHeat: 33_000_000, GrowthPct: 38, VolatilityPct: 14},
	{Model: "kimi-k3", BaseHeat: 29_000_000, GrowthPct: 6, VolatilityPct: 9},
	{Model: "gpt-6.2-sol", BaseHeat: 24_000_000, GrowthPct: 18, VolatilityPct: 13},
	{Model: "claude-opus-4-8", BaseHeat: 16_000_000, GrowthPct: 60, VolatilityPct: 16},
	{Model: "qwen-plus", BaseHeat: 11_000_000, GrowthPct: 4, VolatilityPct: 10},
}

// person is one invented user and how they use the site.
type person struct {
	username, display string
	// plan is 1 to 3, or 0 without a subscription.
	plan   int
	period string
	// startedDaysAgo is when the current subscription began, and
	// joinedDaysAgo when the account did.
	startedDaysAgo, joinedDaysAgo int
	// use is the share of the monthly quota used in a full month.
	use float64
	// perDay is what they spend from the balance per day in USD.
	perDay      float64
	balance     float64
	inviter     string
	renewals    int
	upgradeFrom int
	vipDays     int
	// Behaviour the analysis looks for.
	quietDays, addresses, keys, limited int
	churned                             bool
}

var people = []person{
	{username: "demo", display: "林知夏", plan: 2, period: "month", startedDaysAgo: 49, joinedDaysAgo: 96, use: 0.62, perDay: 0.35, balance: 186.4, renewals: 1, upgradeFrom: 1, keys: 3, addresses: 2},
	{username: "newbie", display: "新用户", joinedDaysAgo: 0, balance: 40},
	{username: "vipuser", display: "周南", joinedDaysAgo: 74, perDay: 2.6, balance: 41.8, vipDays: 58, keys: 2, addresses: 2},
	{username: "expiring", display: "沈砚", plan: 1, period: "month", startedDaysAgo: 28, joinedDaysAgo: 40, use: 0.97, perDay: 0.2, balance: 3.2, inviter: "demo"},
	{username: "chen_mo", display: "陈默", plan: 2, period: "month", startedDaysAgo: 17, joinedDaysAgo: 60, use: 1.9, perDay: 1.1, balance: 12.5, inviter: "demo", limited: 34},
	{username: "aki_studio", display: "Aki Studio", plan: 3, period: "month", startedDaysAgo: 52, joinedDaysAgo: 110, use: 0.71, balance: 88, keys: 6, addresses: 5, renewals: 1},
	{username: "liu_yan", display: "刘砚", plan: 2, period: "month", startedDaysAgo: 83, joinedDaysAgo: 130, use: 0.44, balance: 9.6, inviter: "demo", renewals: 2},
	{username: "tomhale", display: "Tom Hale", plan: 2, period: "month", startedDaysAgo: 9, joinedDaysAgo: 33, use: 0.93, perDay: 0.4, balance: 18, inviter: "demo"},
	{username: "xu_jing", display: "许静", plan: 1, period: "month", startedDaysAgo: 21, joinedDaysAgo: 21, use: 0.22, balance: 1.5},
	{username: "devops_li", display: "李工", plan: 3, period: "month", startedDaysAgo: 24, joinedDaysAgo: 88, use: 0.95, perDay: 1.8, balance: 65, keys: 4, addresses: 3, limited: 12, upgradeFrom: 2},
	{username: "mia_w", display: "Mia Wang", plan: 1, period: "month", startedDaysAgo: 40, joinedDaysAgo: 41, use: 0.51, balance: 4.4, inviter: "aki_studio", renewals: 1},
	{username: "zhao_kai", display: "赵凯", plan: 2, period: "month", startedDaysAgo: 27, joinedDaysAgo: 58, use: 0.38, balance: 7.2, quietDays: 9},
	{username: "sora_dev", display: "Sora", plan: 2, period: "month", startedDaysAgo: 12, joinedDaysAgo: 45, use: 1.7, balance: 22, keys: 9, addresses: 41, limited: 58},
	{username: "han_yu", display: "韩雨", plan: 1, period: "month", startedDaysAgo: 6, joinedDaysAgo: 6, use: 0.67, balance: 2, inviter: "demo"},
	{username: "peter_n", display: "Peter N.", plan: 2, period: "month", startedDaysAgo: 88, joinedDaysAgo: 140, use: 0.55, balance: 11, renewals: 2},
	{username: "gu_an", display: "顾安", plan: 1, period: "month", startedDaysAgo: 15, joinedDaysAgo: 29, use: 1.5, perDay: 0.5, balance: 6.8, inviter: "aki_studio"},
	{username: "wen_bo", display: "温博", plan: 1, period: "month", startedDaysAgo: 65, joinedDaysAgo: 66, use: 0.12, balance: 0.8, quietDays: 16, renewals: 2},
	{username: "lily_z", display: "Lily", plan: 2, period: "month", startedDaysAgo: 29, joinedDaysAgo: 92, use: 0.74, balance: 15.5, renewals: 2},
	{username: "fang_zhou", display: "方舟", plan: 3, period: "month", startedDaysAgo: 5, joinedDaysAgo: 20, use: 0.66, balance: 34, keys: 3},
	{username: "qin_lan", display: "秦岚", plan: 1, period: "month", startedDaysAgo: 19, joinedDaysAgo: 19, use: 0.35, balance: 3},
	{username: "noah_c", display: "Noah", plan: 2, period: "month", startedDaysAgo: 3, joinedDaysAgo: 3, use: 0.52, balance: 8, inviter: "tomhale"},
	{username: "su_he", display: "苏禾", plan: 1, period: "month", startedDaysAgo: 26, joinedDaysAgo: 55, use: 0.58, balance: 2.4},
	{username: "yao_ming", display: "姚明远", plan: 2, period: "month", startedDaysAgo: 30, joinedDaysAgo: 71, use: 0.81, balance: 19, vipDays: 30, renewals: 1},
	{username: "bai_lu", display: "白鹭", plan: 1, period: "month", startedDaysAgo: 2, joinedDaysAgo: 2, use: 0.4, balance: 1},
	{username: "old_wang", display: "老王", plan: 1, period: "month", startedDaysAgo: 44, joinedDaysAgo: 70, use: 0.3, balance: 0.6, churned: true},
	{username: "jiang_nan", display: "江南", plan: 2, period: "month", startedDaysAgo: 51, joinedDaysAgo: 80, use: 0.2, balance: 5, churned: true},
	{username: "emma_r", display: "Emma R.", plan: 1, period: "month", startedDaysAgo: 38, joinedDaysAgo: 39, use: 0.77, perDay: 0.6, balance: 13, churned: true},
	{username: "payg_team", display: "按量小队", joinedDaysAgo: 85, perDay: 6.2, balance: 210, keys: 5, addresses: 6},
	{username: "ren_yi", display: "任意", joinedDaysAgo: 31, perDay: 0.9, balance: 5.7, inviter: "demo"},
	{username: "carlos_m", display: "Carlos", joinedDaysAgo: 48, perDay: 1.7, balance: 16, vipDays: 12},
	{username: "tang_li", display: "唐梨", joinedDaysAgo: 14, perDay: 0.3, balance: 2.1},
	{username: "ivy_song", display: "宋艾", joinedDaysAgo: 8, balance: 1},
}
