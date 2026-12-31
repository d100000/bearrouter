package main

import (
	"cmp"
	"fmt"
	"math/rand/v2"
	"slices"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/billing_setting"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
)

const (
	usageDays    = 90
	logDays      = 30
	overviewDays = 7
	batchSize    = 200
	day          = 24 * 60 * 60
)

type account struct {
	Username    string `json:"username"`
	Password    string `json:"password"`
	Role        int    `json:"role"`
	DisplayName string `json:"display_name"`
}

type seeder struct {
	upstream string
	now      int64
	random   *rand.Rand
	people   []*member
	admin    model.User
	plans    []model.SubscriptionPlan
	channels []model.Channel
	requests int

	logs     []model.Log
	events   []model.OverviewAttemptEvent
	hourly   map[model.QuotaData]*model.QuotaData
	perf     map[string]*model.PerfMetric
	spent    map[int]int64
	keySpent map[int]int64
	orders   []paidOrder
}

type paidOrder struct {
	order   model.SubscriptionOrder
	inviter int
	plan    *model.SubscriptionPlan
}

// member is a person with what was created for them.
type member struct {
	person
	user   model.User
	tokens []model.Token
	sub    *model.UserSubscription
	used   int64
	calls  int
	wallet int64
	// Usage in the windows of the current subscription.
	window5h, week, month int64
}

func newSeed(upstream string) *seeder {
	return &seeder{
		upstream: upstream, now: common.GetTimestamp(), random: rand.New(rand.NewPCG(20261224, 7)),
		hourly: map[model.QuotaData]*model.QuotaData{}, perf: map[string]*model.PerfMetric{},
		spent: map[int]int64{}, keySpent: map[int]int64{},
	}
}

func (s *seeder) run() error {
	for _, step := range []func() error{
		s.addUsers, s.addSettings, s.addChannels, s.addPlans, s.addKeys, s.addSubscriptions, s.saveOrders, s.addUsage,
		s.saveUsage, s.addWallets, s.addCodes, s.addInspections,
	} {
		if err := step(); err != nil {
			return err
		}
	}
	return nil
}

func (s *seeder) ago(days float64) int64 { return s.now - int64(days*day) }

func (s *seeder) addUsers() error {
	var accounts []account
	if err := common.Unmarshal(accountsJSON, &accounts); err != nil {
		return err
	}
	passwords := map[string]string{}
	for _, item := range accounts {
		passwords[item.Username] = item.Password
		if item.Role < common.RoleAdminUser {
			continue
		}
		s.admin = model.User{Username: item.Username, Password: item.Password, DisplayName: item.DisplayName, Role: item.Role, Status: common.UserStatusEnabled, Group: "default"}
		if err := s.admin.Insert(0); err != nil {
			return err
		}
	}
	ids := map[string]int{}
	for _, item := range people {
		password := passwords[item.username]
		if password == "" {
			// Nobody signs in as the others.
			random, err := common.GenerateRandomCharsKey(20)
			if err != nil {
				return err
			}
			password = random
		}
		user := model.User{
			Username: item.username, Password: password, DisplayName: item.display, Email: item.username + "@example.com",
			Role: common.RoleCommonUser, Status: common.UserStatusEnabled, Group: "default", InviterId: ids[item.inviter],
		}
		if err := user.Insert(ids[item.inviter]); err != nil {
			return err
		}
		ids[item.username] = user.Id
		joined := s.now - 1800
		if item.joinedDaysAgo > 0 {
			joined = s.ago(float64(item.joinedDaysAgo) + 0.2)
		}
		if err := model.DB.Model(&user).UpdateColumns(map[string]any{"created_at": joined, "last_login_at": s.ago(s.random.Float64() * 2)}).Error; err != nil {
			return err
		}
		s.people = append(s.people, &member{person: item, user: user})
	}
	return nil
}

func (s *seeder) addSettings() error {
	if err := model.DB.Create(&model.Setup{Version: common.Version, InitializedAt: s.ago(150)}).Error; err != nil {
		return err
	}
	constant.Setup = true
	options := map[string]string{
		"ServerAddress":   "http://localhost:3400",
		"QuotaForInviter": "0", "QuotaForInvitee": "0",
		// The demo site opens payments without a real operator's confirmation.
		"payment_setting.compliance_confirmed":     "true",
		"payment_setting.compliance_terms_version": operation_setting.CurrentComplianceTermsVersion,
		"payment_setting.compliance_confirmed_at":  fmt.Sprint(s.now),
		"payment_setting.compliance_confirmed_by":  fmt.Sprint(s.admin.Id),
		// A nearly full development disk must not turn requests away.
		"performance_setting.monitor_disk_threshold": "0",
		"affiliate_setting.commission_enabled":       "true",
		"inspection_setting.enabled":                 "true",
		"affiliate_setting.default_ratio":            "5",
	}
	settings := map[string]any{
		"vip_setting": vipSetting, "subscription_setting": operation_setting.SubscriptionSetting{BalanceOnlyModels: balanceOnly},
		"ranking_setting": operation_setting.RankingSetting{Enabled: true, Disclose: true, Models: rankingHeat},
	}
	for name, setting := range settings {
		data, err := common.Marshal(setting)
		if err != nil {
			return err
		}
		var fields map[string]any
		if err := common.Unmarshal(data, &fields); err != nil {
			return err
		}
		for field, value := range fields {
			text, ok := value.(string)
			if !ok {
				encoded, err := common.Marshal(value)
				if err != nil {
					return err
				}
				text = string(encoded)
			}
			options[name+"."+field] = text
		}
	}
	if err := addPrices(options); err != nil {
		return err
	}
	if err := model.UpdateOptionsBulk(options); err != nil {
		return err
	}
	if err := service.GenerateRankingHeat(true); err != nil {
		return err
	}
	return nil
}

// addPrices puts the prices of the demo models beside the built-in ones.
func addPrices(options map[string]string) error {
	ratios := map[string]map[string]float64{"ModelRatio": {}, "CompletionRatio": {}, "CacheRatio": {}}
	for name, builtin := range map[string]string{
		"ModelRatio": ratio_setting.ModelRatio2JSONString(), "CompletionRatio": ratio_setting.CompletionRatio2JSONString(), "CacheRatio": ratio_setting.CacheRatio2JSONString(),
	} {
		values := ratios[name]
		if err := common.Unmarshal([]byte(builtin), &values); err != nil {
			return err
		}
	}
	modes, expressions := map[string]string{}, map[string]string{}
	for _, item := range models {
		ratios["ModelRatio"][item.Name] = item.Ratio
		ratios["CompletionRatio"][item.Name] = item.CompletionRatio
		ratios["CacheRatio"][item.Name] = item.CacheRatio
		if item.BillingExpr != "" {
			modes[item.Name], expressions[item.Name] = billing_setting.BillingModeTieredExpr, item.BillingExpr
		}
	}
	values := map[string]any{"billing_setting.billing_mode": modes, "billing_setting.billing_expr": expressions}
	for name, ratio := range ratios {
		values[name] = ratio
	}
	for name, value := range values {
		data, err := common.Marshal(value)
		if err != nil {
			return err
		}
		options[name] = string(data)
	}
	return nil
}

func (s *seeder) addChannels() error {
	vendors := map[string]int{}
	for _, item := range models {
		if item.Vendor != "" && vendors[item.Vendor] == 0 {
			vendor := model.Vendor{Name: item.Vendor, Icon: item.Icon}
			if err := vendor.Insert(); err != nil {
				return err
			}
			vendors[item.Vendor] = vendor.Id
		}
		meta := model.Model{ModelName: item.Name, Description: item.Description, Icon: item.Icon, VendorID: vendors[item.Vendor], Status: 1}
		if err := model.DB.Create(&meta).Error; err != nil {
			return err
		}
	}
	for index, item := range channels {
		names := []string{}
		for _, candidate := range models {
			if slices.Contains(candidate.Channels, index) {
				names = append(names, candidate.Name)
			}
		}
		weight, priority, autoBan := uint(10), int64(0), 1
		channel := model.Channel{
			Type: constant.ChannelTypeOpenAI, Key: "demo-upstream", Name: item.name, Status: common.ChannelStatusEnabled,
			BaseURL: &s.upstream, Models: strings.Join(names, ","), Group: "default", CostRatio: &item.cost, Weight: &weight,
			Priority: &priority, AutoBan: &autoBan, Balance: item.balance, BalanceUpdatedTime: s.ago(0.1), CreatedTime: s.ago(140),
			TestTime: s.ago(0.05), ResponseTime: 600 + s.random.IntN(900),
		}
		if err := channel.Insert(); err != nil {
			return err
		}
		s.channels = append(s.channels, channel)
	}
	model.InitChannelCache()
	return nil
}

func (s *seeder) addPlans() error {
	s.plans = demoPlans()
	for index := range s.plans {
		s.plans[index].Enabled = true
		if err := s.plans[index].Validate(); err != nil {
			return err
		}
		if err := model.CreateSubscriptionPlan(&s.plans[index]); err != nil {
			return err
		}
	}
	return nil
}

func (s *seeder) addKeys() error {
	names := []string{"默认密钥", "Cursor", "Claude Code", "网站客服", "自动化脚本", "测试", "团队共享", "移动端", "备用"}
	for _, item := range s.people {
		for index := range max(item.keys, 1) {
			key, err := common.GenerateKey()
			if err != nil {
				return err
			}
			token := model.Token{
				UserId: item.user.Id, Key: key, Name: names[index], Status: common.TokenStatusEnabled, ExpiredTime: -1, UnlimitedQuota: true,
				CreatedTime: s.ago(max(float64(item.joinedDaysAgo-index*4), 0.02)), AccessedTime: s.ago(0.1),
			}
			if err := token.Insert(); err != nil {
				return err
			}
			item.tokens = append(item.tokens, token)
		}
	}
	return nil
}

func (s *seeder) addOrder(item *member, orderType string, plan *model.SubscriptionPlan, period string, amount float64, at int64, fromPlan int) {
	title, planId := vipSetting.Name, 0
	if plan != nil {
		title, planId = plan.Title, plan.Id
	}
	method := []string{"balance", "alipay", "wxpay", "stripe"}[s.random.IntN(4)]
	order := model.SubscriptionOrder{
		UserId: item.user.Id, PlanId: planId, PlanTitle: title, FromPlanId: fromPlan, Money: amount, Period: period, OrderType: orderType,
		TradeNo: fmt.Sprintf("DEMO%d%s", at, common.GetRandomString(6)), PaymentMethod: method, PaymentProvider: method,
		Status: common.TopUpStatusSuccess, CreateTime: at - 40, CompleteTime: at,
	}
	s.orders = append(s.orders, paidOrder{order: order, inviter: item.user.InviterId, plan: plan})
}

// saveOrders writes the orders oldest first, as the site lists them by ID,
// and pays the inviters.
func (s *seeder) saveOrders() error {
	slices.SortStableFunc(s.orders, func(a, b paidOrder) int { return cmp.Compare(a.order.CompleteTime, b.order.CompleteTime) })
	for _, paid := range s.orders {
		order, plan := paid.order, paid.plan
		if err := model.DB.Create(&order).Error; err != nil {
			return err
		}
		if plan == nil || paid.inviter == 0 {
			continue
		}
		ratio := operation_setting.AffiliateRatioBasisPoints(plan.CommissionRatio)
		quota := int(usd(order.Money) * int64(ratio) / 10000)
		if err := model.DB.Exec("UPDATE users SET aff_quota = aff_quota + ?, aff_history = aff_history + ? WHERE id = ?", quota, quota, paid.inviter).Error; err != nil {
			return err
		}
		commission := model.SubscriptionCommission{
			OrderId: order.Id, TradeNo: order.TradeNo, InviterId: paid.inviter, InviteeId: order.UserId, PlanId: plan.Id, PlanTitle: plan.Title,
			OrderType: order.OrderType, Period: order.Period, Amount: order.Money, RatioBp: ratio, CommissionQuota: quota, CreatedAt: order.CompleteTime,
		}
		if err := model.DB.Create(&commission).Error; err != nil {
			return err
		}
	}
	return nil
}

// addSubscriptions opens every subscription today and then moves it back in
// time, so that its terms are the ones the site itself records.
func (s *seeder) addSubscriptions() error {
	for _, item := range s.people {
		if item.vipDays > 0 {
			start := s.ago(float64(30 - item.vipDays%30))
			vip := model.UserVip{UserId: item.user.Id, StartTime: start, EndTime: s.now + int64(item.vipDays)*day, Period: "month", PaidTotal: 5.9, UpdatedAt: start}
			if err := model.DB.Create(&vip).Error; err != nil {
				return err
			}
			s.addOrder(item, model.OrderTypeVip, nil, "month", 5.9, start, 0)
		}
		if item.plan == 0 {
			continue
		}
		plan := &s.plans[item.plan-1]
		sub, err := model.GrantSubscription(item.user.Id, plan.Id, item.period, model.OrderTypeNew)
		if err != nil {
			return err
		}
		if err := model.DB.Where("user_id = ? AND payment_method = ?", item.user.Id, model.OrderTypeNew).Delete(&model.SubscriptionOrder{}).Error; err != nil {
			return err
		}
		price, _ := plan.PriceOf(item.period)
		start := s.ago(float64(item.startedDaysAgo) + s.random.Float64()*0.6)
		sub.StartTime, sub.Source, sub.PaidPeriods, sub.PaidTotal, sub.RenewCount = start, "order", nil, 0, item.renewals
		first, firstPrice := plan, price
		if item.upgradeFrom > 0 {
			first = &s.plans[item.upgradeFrom-1]
			firstPrice, _ = first.PriceOf(item.period)
			sub.UpgradeCount = 1
		}
		s.addOrder(item, model.OrderTypeNew, first, item.period, firstPrice, start, 0)
		if item.upgradeFrom > 0 {
			s.addOrder(item, model.OrderTypeUpgrade, plan, item.period, price-firstPrice, start+8*day, first.Id)
		}
		end := start
		for index := range item.renewals + 1 {
			next := model.AddBillingPeriod(end, item.period)
			sub.PaidPeriods = append(sub.PaidPeriods, model.PaidPeriod{Start: end, End: next, Period: item.period, PlanId: plan.Id, Price: price, Paid: price})
			sub.PaidTotal += price
			if index > 0 {
				s.addOrder(item, model.OrderTypeRenew, plan, item.period, price, min(end-2*day, s.ago(1)), 0)
			}
			end = next
		}
		sub.EndTime, sub.LifetimeUsed = end, 0
		if end <= s.now {
			sub.Status = "expired"
		}
		sub.WindowWeekStart, sub.WindowMonthStart = 0, 0
		item.sub = sub
	}
	return nil
}
