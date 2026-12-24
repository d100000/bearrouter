package main

import (
	"cmp"
	"fmt"
	"math"
	"slices"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
)

// hours is how busy each hour of the day is.
var hours = [24]int{2, 1, 1, 1, 1, 1, 2, 4, 7, 10, 11, 9, 7, 9, 11, 12, 11, 9, 7, 8, 10, 11, 8, 4}

// addUsage simulates each person's requests day by day.
func (s *seeder) addUsage() error {
	for _, item := range s.people {
		for daysAgo := min(item.joinedDaysAgo, usageDays-1); daysAgo >= 0; daysAgo-- {
			if daysAgo < item.quietDays {
				continue
			}
			start := model.UsageDayStart(s.now, daysAgo)
			share := 1.0
			if daysAgo == 0 {
				// Even just after midnight today's figures are not empty.
				share = max(s.busyShare(int(s.now-start)/3600), 0.4)
			}
			mood := (0.55 + s.random.Float64()*0.9) * share
			if weekday := time.Unix(start, 0).Weekday(); weekday == time.Saturday || weekday == time.Sunday {
				mood *= 0.6
			}
			if daysAgo > 0 && s.random.IntN(12) == 0 {
				continue
			}
			covered := item.sub != nil && start+day > item.sub.StartTime && start < item.sub.EndTime
			if covered {
				plan := s.planAt(item, start+day/2)
				if err := s.spend(item, start, float64(plan.WindowMonthQuota)/30*item.use*mood, true); err != nil {
					return err
				}
			}
			if item.perDay > 0 {
				if err := s.spend(item, start, item.perDay*common.QuotaPerUnit*mood, false); err != nil {
					return err
				}
			}
		}
	}
	return s.flush(true)
}

func (s *seeder) busyShare(hour int) float64 {
	done, total := 0, 0
	for index, weight := range hours {
		total += weight
		if index <= hour {
			done += weight
		}
	}
	return float64(done) / float64(total)
}

func (s *seeder) planAt(item *member, at int64) *model.SubscriptionPlan {
	if item.upgradeFrom > 0 && at < item.sub.StartTime+8*day {
		return &s.plans[item.upgradeFrom-1]
	}
	return &s.plans[item.plan-1]
}

func (s *seeder) randomTime(start int64) int64 {
	for {
		hour := s.random.IntN(24)
		if s.random.IntN(12) >= hours[hour] {
			continue
		}
		if at := start + int64(hour*3600+s.random.IntN(3600)); at < s.now-30 {
			return at
		}
		if start+1800 > s.now {
			return max(start, s.now-60)
		}
	}
}

// pick chooses a model the plan covers or, with covered false, one that it
// leaves to the balance.
func (s *seeder) pick(plan *model.SubscriptionPlan, covered bool) demoModel {
	for {
		item := models[s.random.IntN(len(models))]
		if s.random.IntN(26) >= item.weight {
			continue
		}
		if plan == nil {
			return item
		}
		terms := model.SubscriptionTerms{AllModels: plan.AllModels, Models: plan.Models}
		if terms.AllowsModel(item.name, item.name == balanceOnly[0]) == covered {
			return item
		}
	}
}

// spend makes requests of one day until their quota reaches target.
func (s *seeder) spend(item *member, start int64, target float64, subscription bool) error {
	for spent := 0.0; spent < target; {
		at := s.randomTime(start)
		var plan *model.SubscriptionPlan
		source, reason := model.UsageBillingWallet, "no_subscription"
		if item.sub != nil && at >= item.sub.StartTime && at < item.sub.EndTime {
			reason = "model_not_in_plan"
			if subscription {
				plan, source, reason = s.planAt(item, at), model.UsageBillingSubscription, ""
			}
		} else if subscription {
			spent += target / 4
			continue
		}
		used := s.pick(s.planOf(item, at), source == model.UsageBillingSubscription)
		if source == model.UsageBillingWallet && used.name == balanceOnly[0] && item.sub != nil {
			reason = "balance_only"
		}
		prompt := 400 + int(math.Exp(s.random.NormFloat64()*1.1+8.9))
		completion := 60 + int(math.Exp(s.random.NormFloat64()*0.8+6.7))
		prompt, completion = min(prompt, 180_000), min(completion, 16_000)
		ratio, _, _ := ratio_setting.GetModelRatio(used.name)
		completionRatio := ratio_setting.GetCompletionRatio(used.name)
		base := (float64(prompt) + float64(completion)*completionRatio) * ratio
		quota := base
		vip := 1.0
		if source == model.UsageBillingWallet && item.vipDays > 0 && at > s.ago(float64(30-item.vipDays%30)) {
			if discount, ok := vipSetting.ModelDiscount(used.name); ok {
				vip = discount
				quota *= discount
			}
		}
		if source == model.UsageBillingSubscription && item.sub != nil && at >= item.sub.Windows(s.now)[2].StartAt && item.month+int64(quota) > plan.WindowMonthQuota {
			// The month ran out: the balance takes over.
			source, reason = model.UsageBillingWallet, "quota_exhausted"
		}
		spent += quota
		s.record(item, request{
			at: at, model: used, channel: used.channels[s.random.IntN(len(used.channels))], prompt: prompt, completion: completion,
			quota: int(quota), base: base, ratio: ratio, completionRatio: completionRatio, source: source, reason: reason, vip: vip, plan: s.planOf(item, at),
		})
		if err := s.flush(false); err != nil {
			return err
		}
	}
	return nil
}

func (s *seeder) planOf(item *member, at int64) *model.SubscriptionPlan {
	if item.sub == nil || at < item.sub.StartTime || at >= item.sub.EndTime {
		return nil
	}
	return s.planAt(item, at)
}

type request struct {
	at                     int64
	model                  demoModel
	channel                int
	prompt, completion     int
	quota                  int
	base                   float64
	ratio, completionRatio float64
	source, reason         string
	vip                    float64
	plan                   *model.SubscriptionPlan
	latency, firstToken    int64
}

func (s *seeder) record(item *member, r request) {
	s.requests++
	channel := s.channels[r.channel]
	token := item.tokens[s.random.IntN(len(item.tokens))]
	ip := fmt.Sprintf("203.0.113.%d", 1+(item.user.Id*7+s.random.IntN(max(item.addresses, 1)))%250)
	r.firstToken = int64(350 + s.random.ExpFloat64()*650)
	r.latency = r.firstToken + int64(float64(r.completion)/r.model.tps*1000)
	planId := 0
	if r.plan != nil {
		planId = r.plan.Id
	}
	cost := r.base * *channel.CostRatio
	model.RecordUsage(model.UsageRecord{
		At: r.at, UserId: item.user.Id, PlanId: planId, Source: r.source, ModelName: r.model.name, ChannelId: channel.Id,
		Requests: 1, Quota: int64(r.quota), Cost: cost, TokenId: token.Id, ClientIP: ip,
	})
	item.used += int64(r.quota)
	item.calls++
	s.spent[channel.Id] += int64(r.quota)
	s.keySpent[token.Id] += int64(r.quota)
	if r.source == model.UsageBillingWallet {
		item.wallet += int64(r.quota)
	} else {
		item.sub.LifetimeUsed += int64(r.quota)
		windows := item.sub.Windows(s.now)
		if r.at >= windows[2].StartAt {
			item.month += int64(r.quota)
		}
		if r.at >= windows[1].StartAt {
			item.week += int64(r.quota)
		}
		if r.at >= s.now-4*3600 {
			item.window5h += int64(r.quota)
		}
	}
	if r.at < s.ago(logDays) {
		return
	}
	failed := s.random.IntN(70) == 0
	s.addLog(item, token, channel, ip, r, cost, planId, false)
	if failed {
		s.addLog(item, token, channel, ip, r, 0, planId, true)
	}

	hour := r.at - r.at%3600
	key := model.QuotaData{UserID: item.user.Id, Username: item.user.Username, ModelName: r.model.name, CreatedAt: hour, UseGroup: "default", TokenID: token.Id, ChannelID: channel.Id}
	row := s.hourly[key]
	if row == nil {
		copied := key
		row = &copied
		s.hourly[key] = row
	}
	row.TokenUsed += r.prompt + r.completion
	row.Count++
	row.Quota += r.quota

	if r.at >= s.ago(overviewDays) {
		s.addPerformance(r, hour, failed)
		s.addEvent(channel, r, cost, item.user.Id)
	}
}

func (s *seeder) addLog(item *member, token model.Token, channel model.Channel, ip string, r request, cost float64, planId int, failed bool) {
	other := map[string]any{
		"model_ratio": r.ratio, "group_ratio": 1, "completion_ratio": r.completionRatio, "cache_tokens": 0, "cache_ratio": 0,
		"model_price": -1, "user_group_ratio": -1, "frt": r.firstToken, "request_path": "/v1/chat/completions", "billing_source": r.source,
		"admin_info": map[string]any{"use_channel": []string{fmt.Sprint(channel.Id)}, "cost_quota": cost},
	}
	if r.source == model.UsageBillingSubscription {
		other["subscription_id"], other["subscription_plan_id"], other["subscription_plan_title"] = item.sub.Id, planId, r.plan.Title
		other["subscription_consumed"], other["wallet_quota_deducted"] = r.quota, 0
	} else if r.reason != "" {
		other["billing_reason"] = r.reason
	}
	if r.vip != 1 {
		other["wallet_ratio"], other["wallet_ratio_source"] = r.vip, "vip"
	}
	entry := model.Log{
		UserId: item.user.Id, Username: item.user.Username, CreatedAt: r.at, Type: model.LogTypeConsume, TokenName: token.Name, TokenId: token.Id,
		ModelName: r.model.name, Quota: r.quota, PromptTokens: r.prompt, CompletionTokens: r.completion, UseTime: int(r.latency / 1000), IsStream: true,
		ChannelId: channel.Id, Group: "default", Ip: ip, RequestId: common.NewRequestId(),
	}
	if failed {
		entry.CreatedAt, entry.Type, entry.Quota, entry.CompletionTokens = max(r.at-3, 0), model.LogTypeError, 0, 0
		entry.Content = "status_code=503, upstream service temporarily unavailable"
		other = map[string]any{"error_type": "openai_error", "error_code": "upstream_error", "status_code": 503, "channel_id": channel.Id, "channel_name": channel.Name, "admin_info": other["admin_info"]}
	}
	data, _ := common.Marshal(other)
	entry.Other = string(data)
	s.logs = append(s.logs, entry)
}

func (s *seeder) addPerformance(r request, hour int64, failed bool) {
	key := fmt.Sprintf("%s-%d", r.model.name, hour)
	metric := s.perf[key]
	if metric == nil {
		metric = &model.PerfMetric{ModelName: r.model.name, Group: "default", BucketTs: hour}
		s.perf[key] = metric
	}
	metric.RequestCount++
	metric.LastSampleAt = max(metric.LastSampleAt, r.at)
	if failed && s.random.IntN(3) == 0 {
		return
	}
	metric.SuccessCount++
	metric.TotalLatencyMs += r.latency
	metric.TtftSumMs += r.firstToken
	metric.TtftCount++
	metric.OutputTokens += int64(r.completion)
	metric.GenerationMs += r.latency - r.firstToken
}

func (s *seeder) addEvent(channel model.Channel, r request, cost float64, userId int) {
	id := common.NewRequestId()
	firstToken := r.firstToken
	s.events = append(s.events, model.OverviewAttemptEvent{
		ID: id + "-1", RequestID: id, Day: time.Unix(r.at, 0).UTC().Format(time.DateOnly), StartedAt: r.at, FinishedAt: r.at + r.latency/1000, Status: "ready",
		ChannelID: channel.Id, ChannelName: channel.Name, GroupName: "default", ModelName: r.model.name, CostSource: "channel", CostRatio: channel.CostRatio,
		BaseQuota: &r.base, QuotaPerUnit: common.QuotaPerUnit, RevenueQuota: int64(r.quota), RawRevenueQuota: int64(r.quota), CostQuota: cost, CostKnown: true,
		RevenueConfirmed: true, BillingSource: r.source, RequestComplete: true, IsFinal: true, Success: true, LatencyMS: r.latency, FirstTokenMS: &firstToken,
		IsStream: true, InputTokens: int64(r.prompt), OutputTokens: int64(r.completion), UsageSource: "upstream", UpstreamStatusCode: 200, TagsJSON: "[]",
	})
}

func (s *seeder) flush(all bool) error {
	// The logs wait for the end: they are listed by ID, so by insertion order.
	if all && len(s.logs) > 0 {
		slices.SortStableFunc(s.logs, func(a, b model.Log) int { return cmp.Compare(a.CreatedAt, b.CreatedAt) })
		if err := model.LOG_DB.CreateInBatches(s.logs, batchSize).Error; err != nil {
			return err
		}
		s.logs = s.logs[:0]
	}
	if len(s.events) >= 2000 || all && len(s.events) > 0 {
		if err := model.DB.CreateInBatches(s.events, 100).Error; err != nil {
			return err
		}
		s.events = s.events[:0]
	}
	return nil
}

// saveUsage writes the totals that belong to the simulated requests.
func (s *seeder) saveUsage() error {
	if err := model.FlushUsage(); err != nil {
		return err
	}
	rows := make([]model.QuotaData, 0, len(s.hourly))
	for _, row := range s.hourly {
		rows = append(rows, *row)
	}
	if err := model.DB.CreateInBatches(rows, batchSize).Error; err != nil {
		return err
	}
	metrics := make([]model.PerfMetric, 0, len(s.perf))
	for _, metric := range s.perf {
		metrics = append(metrics, *metric)
	}
	if err := model.DB.CreateInBatches(metrics, batchSize).Error; err != nil {
		return err
	}
	for id, quota := range s.spent {
		if err := model.DB.Model(&model.Channel{}).Where("id = ?", id).UpdateColumn("used_quota", quota).Error; err != nil {
			return err
		}
	}
	for id, quota := range s.keySpent {
		if err := model.DB.Model(&model.Token{}).Where("id = ?", id).UpdateColumn("used_quota", quota).Error; err != nil {
			return err
		}
	}
	for _, item := range s.people {
		if item.sub != nil {
			if err := s.saveSubscription(item); err != nil {
				return err
			}
		}
		if err := s.saveLimits(item); err != nil {
			return err
		}
		if err := model.DB.Model(&item.user).UpdateColumns(map[string]any{"used_quota": item.used, "request_count": item.calls, "quota": usd(item.balance)}).Error; err != nil {
			return err
		}
	}
	return model.DB.Model(&model.OverviewCollectionState{}).Where("id = ?", 1).UpdateColumn("collected_since", s.ago(overviewDays)).Error
}

func (s *seeder) saveSubscription(item *member) error {
	sub := item.sub
	windows := sub.Windows(s.now)
	sub.WindowWeekStart, sub.WindowMonthStart = windows[1].StartAt, windows[2].StartAt
	sub.WindowWeekUsed = min(item.week, sub.Terms.WindowWeekQuota)
	sub.WindowMonthUsed = min(item.month, sub.Terms.WindowMonthQuota)
	if item.username == "expiring" {
		// Close to full, to show the warning and the upgrade offer.
		sub.WindowWeekUsed = max(sub.WindowWeekUsed, sub.Terms.WindowWeekQuota*86/100)
	}
	if item.window5h > 0 {
		sub.Window5hStart, sub.Window5hUsed = s.now-4*3600, min(item.window5h, sub.Terms.Window5hQuota)
	}
	return model.DB.Save(sub).Error
}

// saveLimits adds what only happens under parallel load.
func (s *seeder) saveLimits(item *member) error {
	if item.plan == 0 {
		return nil
	}
	limit := s.plans[item.plan-1].MaxConcurrency
	var days []model.SubscriptionUsageDay
	if err := model.DB.Where("user_id = ? AND requests > 0", item.user.Id).Order("day desc").Limit(30).Find(&days).Error; err != nil {
		return err
	}
	for index, row := range days {
		changes := map[string]any{"peak_concurrency": 1 + s.random.IntN(max(limit*2/3, 1))}
		if item.limited > 0 && index < 6 {
			changes["rate_limited"], changes["peak_concurrency"] = item.limited/6+s.random.IntN(4), limit
		}
		if item.use > 0.9 && index%5 == 1 {
			changes["hits_5h"] = 1 + s.random.IntN(2)
		}
		if item.use > 1 && index == 0 {
			changes["hits_month"], changes["hits_week"] = 1, 1
		}
		if err := model.DB.Model(&model.SubscriptionUsageDay{}).Where("id = ?", row.Id).UpdateColumns(changes).Error; err != nil {
			return err
		}
	}
	return nil
}

// addWallets gives everyone who pays from the balance the top-ups for it, and
// inviters the commission on it.
func (s *seeder) addWallets() error {
	var topUps []model.TopUp
	for _, item := range s.people {
		remaining := float64(item.wallet)/common.QuotaPerUnit + item.balance
		if item.joinedDaysAgo == 0 {
			continue
		}
		for at := float64(item.joinedDaysAgo); remaining > 1; at *= 0.6 {
			amount := []int64{10, 20, 50, 100}[min(int(remaining/25), 3)]
			when := s.ago(at)
			method := []string{"alipay", "wxpay", "stripe"}[s.random.IntN(3)]
			topUp := model.TopUp{
				UserId: item.user.Id, Amount: amount, Money: float64(amount), TradeNo: fmt.Sprintf("DEMOTOPUP%d%s", when, common.GetRandomString(6)),
				PaymentMethod: method, PaymentProvider: "epay", CreateTime: when - 30, CompleteTime: when, Status: common.TopUpStatusSuccess,
			}
			topUps = append(topUps, topUp)
			entry := model.Log{UserId: item.user.Id, Username: item.user.Username, CreatedAt: when, Type: model.LogTypeTopup, Content: "Online top-up " + logger.FormatQuota(int(usd(float64(amount)))), Quota: int(usd(float64(amount)))}
			if err := model.LOG_DB.Create(&entry).Error; err != nil {
				return err
			}
			remaining -= float64(amount)
		}
		if item.user.InviterId == 0 {
			continue
		}
		commission := item.wallet * 5 / 100
		invitee := model.AffiliateInvitee{InviteeId: item.user.Id, InviterId: item.user.InviterId, SettledUsedQuota: item.used, Commission: commission, CreatedAt: s.ago(float64(item.joinedDaysAgo)), UpdatedAt: s.ago(0.1)}
		if err := model.DB.Create(&invitee).Error; err != nil {
			return err
		}
		if err := model.DB.Exec("UPDATE users SET aff_count = aff_count + 1, aff_quota = aff_quota + ?, aff_history = aff_history + ? WHERE id = ?", commission, commission, item.user.InviterId).Error; err != nil {
			return err
		}
		profile := model.AffiliateProfile{UserId: item.user.InviterId}
		if err := model.DB.FirstOrCreate(&profile, "user_id = ?", item.user.InviterId).Error; err != nil {
			return err
		}
		if err := model.DB.Exec("UPDATE affiliate_profiles SET invitee_consumed = invitee_consumed + ?, commission_total = commission_total + ?, updated_at = ? WHERE user_id = ?", item.wallet, commission, s.now, item.user.InviterId).Error; err != nil {
			return err
		}
	}
	slices.SortFunc(topUps, func(a, b model.TopUp) int { return cmp.Compare(a.CreateTime, b.CreateTime) })
	return model.DB.CreateInBatches(topUps, batchSize).Error
}

func (s *seeder) addCodes() error {
	add := func(name string, count int, code model.Redemption) error {
		for index := range count {
			key, err := common.GenerateRandomCharsKey(32)
			if err != nil {
				return err
			}
			code.Id, code.Key, code.Name, code.UserId, code.CreatedTime = 0, key, name, s.admin.Id, s.ago(12)
			code.Status = common.RedemptionCodeStatusEnabled
			if index == 0 {
				code.Status, code.UsedUserId, code.RedeemedTime = common.RedemptionCodeStatusUsed, s.people[1+index].user.Id, s.ago(3)
			} else {
				code.UsedUserId, code.RedeemedTime = 0, 0
			}
			if err := model.DB.Create(&code).Error; err != nil {
				return err
			}
		}
		return nil
	}
	if err := add("开业活动 $10", 5, model.Redemption{Quota: int(usd(10))}); err != nil {
		return err
	}
	if err := add("专业版月卡", 4, model.Redemption{PlanId: s.plans[1].Id, Period: "month"}); err != nil {
		return err
	}
	return add("入门版季卡", 3, model.Redemption{PlanId: s.plans[0].Id, Period: "quarter"})
}

func (s *seeder) addInspections() error {
	finding := func(scope, level, title, detail, metric, action, link string) model.InspectionFinding {
		return model.InspectionFinding{Scope: scope, Level: level, Title: title, Detail: detail, Metric: metric, Action: action, Link: link}
	}
	balance := finding("channels", "warning", "渠道余额不足", "1 个渠道的余额低于 $5：演示渠道 · Gemini 线路。", "1", "及时给上游账户充值。", "/channels")
	limited := finding("abuse", "warning", "有用户频繁触发限流", "1 个用户各有至少 50 次请求被限流。", "1", "在成本看板查看名单，确认是滥用还是套餐上限偏低。", "/subscription-cost")
	surge := finding("errors", "critical", "请求错误突增", "错误率从 1.2% 升到 9.6%，共 118 次失败。", "9.6%", "查看最近的错误日志，确认是否由单个上游引起。", "/error-analysis")
	single := finding("channels", "info", "部分模型只有一个渠道", "10 个模型中有 6 个只有一个可用渠道，渠道故障时会中断服务。", "6", "为常用模型增加备用渠道。", "/channels")
	for daysAgo := 9; daysAgo >= 1; daysAgo-- {
		start := model.UsageDayStart(s.now, daysAgo) + 4*3600
		report := model.InspectionReport{
			Status: model.InspectionSucceeded, Level: "info", Trigger: "schedule", StartedAt: start, FinishedAt: start + 6, WindowStart: start - day, WindowEnd: start,
			Findings: []model.InspectionFinding{single}, Summary: "过去 24 小时整体平稳，没有需要立即处理的问题。",
		}
		switch daysAgo {
		case 2:
			report.Level, report.Findings, report.Summary = "warning", []model.InspectionFinding{balance, limited, single}, "发现 2 个警告：一个渠道余额不足，一名用户频繁触发限流。"
		case 5:
			report.Level, report.Findings, report.Summary = "critical", []model.InspectionFinding{surge, balance, single}, "请求错误在 01:00 后明显上升，集中在单个上游，已于 02:10 恢复。"
		case 7:
			report.Status, report.Level, report.Findings, report.Summary, report.Error = model.InspectionFailed, "", nil, "", "The inspection model did not return a usable answer"
		}
		data, err := common.Marshal(report.Findings)
		if err != nil {
			return err
		}
		report.FindingCount, report.SizeBytes = len(report.Findings), len(data)+len(report.Summary)
		if err := model.CreateInspectionReport(&report); err != nil {
			return err
		}
	}
	return nil
}
