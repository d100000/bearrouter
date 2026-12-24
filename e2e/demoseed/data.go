package main

import (
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

type demoModel struct {
	name, vendor, icon, tags, description string
	// channels lists the serving channels by their index in channels.
	channels []int
	// weight is how often subscribers use the model.
	weight int
	tps    float64
}

var models = []demoModel{
	{"gpt-5", "OpenAI", "OpenAI", "对话,推理,识图", "OpenAI 旗舰模型，适合复杂推理和长文写作", []int{0, 1}, 20, 78},
	{"gpt-5-mini", "OpenAI", "OpenAI", "对话,识图", "速度与价格均衡的日常模型", []int{0, 1}, 26, 142},
	{"gpt-5-nano", "OpenAI", "OpenAI", "对话", "价格最低，适合分类、抽取等轻量任务", []int{0}, 10, 210},
	{"claude-opus-4-7", "Anthropic", "Claude.Color", "对话,编程,推理", "Anthropic 高端编程与智能体模型", []int{2}, 7, 52},
	{"claude-sonnet-4-5-20250929", "Anthropic", "Claude.Color", "对话,编程", "写代码与智能体任务的主力模型", []int{2, 1}, 24, 74},
	{"claude-haiku-4-5-20251001", "Anthropic", "Claude.Color", "对话,编程", "响应快的 Claude 模型", []int{2}, 12, 165},
	{"gemini-2.5-pro", "Google", "Gemini.Color", "对话,识图,长上下文", "百万级上下文，适合长文档分析", []int{3}, 9, 88},
	{"gemini-2.5-flash", "Google", "Gemini.Color", "对话,识图", "低延迟的多模态模型", []int{3}, 13, 190},
	{"deepseek-chat", "DeepSeek", "DeepSeek.Color", "对话", "高性价比的中文对话模型", []int{1}, 12, 60},
	{"claude-opus-4-8", "Anthropic", "Claude.Color", "对话,编程,推理", "Anthropic 最新高端模型，仅支持余额调用", []int{2}, 3, 48},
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
	{"演示渠道 · Claude 线路", 0.36, 58.4},
	{"演示渠道 · Gemini 线路", 0.31, 4.1},
}

func usd(amount float64) int64 { return int64(amount * 500000) }

func prices(month, quarter, year float64) map[string]model.PeriodPrice {
	return map[string]model.PeriodPrice{
		"month": {Price: month, Enabled: true}, "quarter": {Price: quarter, Enabled: true}, "year": {Price: year, Enabled: true},
	}
}

func demoPlans() []model.SubscriptionPlan {
	return []model.SubscriptionPlan{
		{
			Title: "入门版", Subtitle: "个人尝鲜，够日常问答", LevelRank: 1, SortOrder: 1,
			Description:  "常用轻量模型\n写作、翻译、日常问答\n超出额度可用余额继续",
			PeriodPrices: prices(9.9, 26.7, 94.8), Window5hQuota: usd(3), WindowWeekQuota: usd(12), WindowMonthQuota: usd(36),
			MaxConcurrency: 3, Rpm: 30, CommissionRatio: 10,
			Models: []string{"gpt-5-mini", "gpt-5-nano", "claude-haiku-4-5-20251001", "gemini-2.5-flash", "deepseek-chat"},
			I18n: map[string]model.PlanText{
				"en":    {Title: "Starter", Subtitle: "For everyday questions", Description: "Popular lightweight models\nWriting, translation and daily questions\nKeep going on your balance when quota runs out"},
				"zh-TW": {Title: "入門版", Subtitle: "個人嘗鮮，足夠日常問答", Description: "常用輕量模型\n寫作、翻譯、日常問答\n超出額度可用餘額繼續"},
			},
		},
		{
			Title: "专业版", Subtitle: "开发者和重度用户的主力选择", LevelRank: 2, SortOrder: 2, Recommended: true,
			Description:  "包含 GPT-5 与 Claude Sonnet\n可接入 Claude Code、Cursor 等工具\n更高并发，适合全天使用",
			PeriodPrices: prices(29.9, 80.7, 286.8), Window5hQuota: usd(10), WindowWeekQuota: usd(38), WindowMonthQuota: usd(115),
			MaxConcurrency: 8, Rpm: 90, CommissionRatio: 12,
			Models: []string{"gpt-5", "gpt-5-mini", "gpt-5-nano", "claude-sonnet-4-5-20250929", "claude-haiku-4-5-20251001", "gemini-2.5-pro", "gemini-2.5-flash", "deepseek-chat"},
			I18n: map[string]model.PlanText{
				"en":    {Title: "Pro", Subtitle: "The main choice for developers", Description: "Includes GPT-5 and Claude Sonnet\nWorks with Claude Code, Cursor and more\nHigher concurrency for all-day use"},
				"zh-TW": {Title: "專業版", Subtitle: "開發者與重度使用者的主力選擇", Description: "包含 GPT-5 與 Claude Sonnet\n可接入 Claude Code、Cursor 等工具\n更高並行數，適合全天使用"},
			},
		},
		{
			Title: "旗舰版", Subtitle: "小团队与智能体长时间运行", LevelRank: 3, SortOrder: 3, AllModels: true,
			Description:  "全部订阅可用模型\n包含 Claude Opus\n最高并发与速率",
			PeriodPrices: prices(99, 267, 948), Window5hQuota: usd(36), WindowWeekQuota: usd(130), WindowMonthQuota: usd(400),
			MaxConcurrency: 20, Rpm: 300, CommissionRatio: 15,
			I18n: map[string]model.PlanText{
				"en":    {Title: "Ultra", Subtitle: "For small teams and long-running agents", Description: "Every model that subscriptions cover\nIncludes Claude Opus\nHighest concurrency and rate"},
				"zh-TW": {Title: "旗艦版", Subtitle: "小團隊與智能體長時間執行", Description: "全部訂閱可用模型\n包含 Claude Opus\n最高並行數與速率"},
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
		{Model: "gpt-5", Ratio: 0.8}, {Model: "gpt-5-mini", Ratio: 0.75}, {Model: "claude-sonnet-4-5-20250929", Ratio: 0.85},
		{Model: "claude-opus-4-8", Ratio: 0.9}, {Model: "gemini-2.5-pro", Ratio: 0.8},
	},
}

var rankingHeat = []operation_setting.RankingHeatModel{
	{Model: "claude-sonnet-4-5-20250929", BaseHeat: 92_000_000, GrowthPct: 24, VolatilityPct: 9},
	{Model: "gpt-5", BaseHeat: 81_000_000, GrowthPct: 15, VolatilityPct: 8},
	{Model: "gpt-5-mini", BaseHeat: 67_000_000, GrowthPct: 31, VolatilityPct: 12},
	{Model: "gemini-2.5-flash", BaseHeat: 52_000_000, GrowthPct: 12, VolatilityPct: 10},
	{Model: "deepseek-chat", BaseHeat: 47_000_000, GrowthPct: -8, VolatilityPct: 11},
	{Model: "claude-opus-4-7", BaseHeat: 33_000_000, GrowthPct: 38, VolatilityPct: 14},
	{Model: "gemini-2.5-pro", BaseHeat: 29_000_000, GrowthPct: 6, VolatilityPct: 9},
	{Model: "claude-haiku-4-5-20251001", BaseHeat: 24_000_000, GrowthPct: 18, VolatilityPct: 13},
	{Model: "claude-opus-4-8", BaseHeat: 16_000_000, GrowthPct: 60, VolatilityPct: 16},
	{Model: "gpt-5-nano", BaseHeat: 11_000_000, GrowthPct: 4, VolatilityPct: 10},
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
	{username: "aki_studio", display: "Aki Studio", plan: 3, period: "quarter", startedDaysAgo: 52, joinedDaysAgo: 110, use: 0.71, balance: 88, keys: 6, addresses: 5, renewals: 0},
	{username: "liu_yan", display: "刘砚", plan: 2, period: "year", startedDaysAgo: 83, joinedDaysAgo: 130, use: 0.44, balance: 9.6, inviter: "demo"},
	{username: "tomhale", display: "Tom Hale", plan: 2, period: "month", startedDaysAgo: 9, joinedDaysAgo: 33, use: 0.93, perDay: 0.4, balance: 18, inviter: "demo"},
	{username: "xu_jing", display: "许静", plan: 1, period: "month", startedDaysAgo: 21, joinedDaysAgo: 21, use: 0.22, balance: 1.5},
	{username: "devops_li", display: "李工", plan: 3, period: "month", startedDaysAgo: 24, joinedDaysAgo: 88, use: 0.95, perDay: 1.8, balance: 65, keys: 4, addresses: 3, limited: 12, upgradeFrom: 2},
	{username: "mia_w", display: "Mia Wang", plan: 1, period: "quarter", startedDaysAgo: 40, joinedDaysAgo: 41, use: 0.51, balance: 4.4, inviter: "aki_studio"},
	{username: "zhao_kai", display: "赵凯", plan: 2, period: "month", startedDaysAgo: 27, joinedDaysAgo: 58, use: 0.38, balance: 7.2, quietDays: 9},
	{username: "sora_dev", display: "Sora", plan: 2, period: "month", startedDaysAgo: 12, joinedDaysAgo: 45, use: 1.7, balance: 22, keys: 9, addresses: 41, limited: 58},
	{username: "han_yu", display: "韩雨", plan: 1, period: "month", startedDaysAgo: 6, joinedDaysAgo: 6, use: 0.67, balance: 2, inviter: "demo"},
	{username: "peter_n", display: "Peter N.", plan: 2, period: "quarter", startedDaysAgo: 88, joinedDaysAgo: 140, use: 0.55, balance: 11},
	{username: "gu_an", display: "顾安", plan: 1, period: "month", startedDaysAgo: 15, joinedDaysAgo: 29, use: 1.5, perDay: 0.5, balance: 6.8, inviter: "aki_studio"},
	{username: "wen_bo", display: "温博", plan: 1, period: "year", startedDaysAgo: 65, joinedDaysAgo: 66, use: 0.12, balance: 0.8, quietDays: 16},
	{username: "lily_z", display: "Lily", plan: 2, period: "month", startedDaysAgo: 29, joinedDaysAgo: 92, use: 0.74, balance: 15.5, renewals: 2},
	{username: "fang_zhou", display: "方舟", plan: 3, period: "month", startedDaysAgo: 5, joinedDaysAgo: 20, use: 0.66, balance: 34, keys: 3},
	{username: "qin_lan", display: "秦岚", plan: 1, period: "month", startedDaysAgo: 19, joinedDaysAgo: 19, use: 0.35, balance: 3},
	{username: "noah_c", display: "Noah", plan: 2, period: "month", startedDaysAgo: 3, joinedDaysAgo: 3, use: 0.52, balance: 8, inviter: "tomhale"},
	{username: "su_he", display: "苏禾", plan: 1, period: "month", startedDaysAgo: 26, joinedDaysAgo: 55, use: 0.58, balance: 2.4},
	{username: "yao_ming", display: "姚明远", plan: 2, period: "year", startedDaysAgo: 30, joinedDaysAgo: 71, use: 0.81, balance: 19, vipDays: 30},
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
