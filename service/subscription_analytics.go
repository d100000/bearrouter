package service

import (
	"cmp"
	"fmt"
	"math"
	"slices"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
)

const (
	analyticsListLimit = 20
	// prepaidDays is how far back a purchase can still pay for the range: a few
	// periods bought in advance.
	prepaidDays = 3 * 366
)

// analyticsData is what the cost board and the analytics share: usage by day,
// purchases spread over the time they were bought for, and commissions.
type analyticsData struct {
	from, to, now int64
	days          []string
	plans         map[int]model.SubscriptionPlan
	subs          []model.UserSubscription
	active        []model.UserSubscription
	commissions   []model.SubscriptionCommission
	names         map[int]string
}

func loadAnalyticsData(days int) (*analyticsData, error) {
	if err := model.FlushUsage(); err != nil {
		return nil, err
	}
	now := common.GetTimestamp()
	data := &analyticsData{from: model.UsageDayStart(now, days-1), to: now, now: now, names: map[int]string{}}
	for offset := days - 1; offset >= 0; offset-- {
		data.days = append(data.days, model.UsageDay(model.UsageDayStart(now, offset)))
	}
	var err error
	if data.plans, err = model.SubscriptionPlanTexts(); err != nil {
		return nil, err
	}
	if data.subs, err = model.ListSubscriptionsBetween(data.from, data.to); err != nil {
		return nil, err
	}
	for _, sub := range data.subs {
		if sub.InForce(now) {
			data.active = append(data.active, sub)
		}
	}
	if data.commissions, err = model.ListCommissionsSince(data.from - prepaidDays*secondsPerDay); err != nil {
		return nil, err
	}
	users, err := model.ListSubscriberUsers("")
	if err != nil {
		return nil, err
	}
	for _, user := range users {
		data.names[user.Id] = user.Username
	}
	return data, nil
}

func (d *analyticsData) planTitle(id int) string {
	if plan, ok := d.plans[id]; ok {
		return plan.Title
	}
	return fmt.Sprintf("#%d", id)
}

type planPeriod struct {
	planId int
	period string
}

// revenue sums the subscription income of a time range by plan and period.
func (d *analyticsData) revenue(from, to int64) map[planPeriod]float64 {
	income := map[planPeriod]float64{}
	for _, sub := range d.subs {
		for _, period := range sub.PaidPeriods {
			if amount := period.Amortized(from, to, sub.EndTime); amount > 0 {
				income[planPeriod{period.PlanId, period.Period}] += amount
			}
		}
	}
	return income
}

// commission sums the order commissions of a time range, in USD. The
// commission of a renewal belongs to the period it bought, which starts when
// the one before ends.
func (d *analyticsData) commission(from, to int64) map[planPeriod]float64 {
	paid, paidUntil := map[planPeriod]float64{}, map[int]int64{}
	for _, item := range d.commissions {
		start := item.CreatedAt
		if item.OrderType == model.OrderTypeRenew {
			start = max(start, paidUntil[item.InviteeId])
		}
		period := model.PaidPeriod{Start: start, End: model.AddBillingPeriod(start, item.Period), Paid: QuotaToUSD(float64(item.CommissionQuota))}
		if item.OrderType != model.OrderTypeUpgrade {
			paidUntil[item.InviteeId] = period.End
		}
		if amount := period.Amortized(from, to, period.End); amount > 0 {
			paid[planPeriod{item.PlanId, item.Period}] += amount
		}
	}
	return paid
}

func sumOf[K comparable](values map[K]float64) float64 {
	total := 0.0
	for _, value := range values {
		total += value
	}
	return total
}

type PlanShare struct {
	PlanId int     `json:"plan_id"`
	Title  string  `json:"title"`
	Active int     `json:"active"`
	Share  float64 `json:"share"`
}

type CostShare struct {
	Id    int     `json:"id"`
	Name  string  `json:"name"`
	Cost  float64 `json:"cost"`
	Share float64 `json:"share"`
}

type PlanMargin struct {
	PlanId     int     `json:"plan_id"`
	Title      string  `json:"title"`
	Period     string  `json:"period"`
	Revenue    float64 `json:"revenue"`
	Cost       float64 `json:"cost"`
	Commission float64 `json:"commission"`
	Margin     float64 `json:"margin"`
	MarginRate float64 `json:"margin_rate"`
}

type CostTrendPoint struct {
	Day     string  `json:"day"`
	Cost    float64 `json:"cost"`
	Revenue float64 `json:"revenue"`
}

type UtilizationBucket struct {
	Label string `json:"label"`
	Users int    `json:"users"`
}

type LossUser struct {
	UserId    int     `json:"user_id"`
	Username  string  `json:"username"`
	PlanTitle string  `json:"plan_title"`
	Paid      float64 `json:"paid"`
	Cost      float64 `json:"cost"`
	Loss      float64 `json:"loss"`
}

type LossPlan struct {
	PlanId int     `json:"plan_id"`
	Title  string  `json:"title"`
	Margin float64 `json:"margin"`
}

type RateLimitedUser struct {
	UserId   int    `json:"user_id"`
	Username string `json:"username"`
	Count    int64  `json:"count"`
}

// SubscriptionCost is the cost board. Every amount is in USD.
type SubscriptionCost struct {
	Scale struct {
		Active int         `json:"active_subscriptions"`
		Mrr    float64     `json:"mrr"`
		Plans  []PlanShare `json:"plans"`
	} `json:"scale"`
	Cost struct {
		Total           float64          `json:"total"`
		PerUser         float64          `json:"per_user"`
		UnknownRequests int64            `json:"unknown_requests"`
		ByPlan          []CostShare      `json:"by_plan"`
		ByModel         []CostShare      `json:"by_model"`
		ByChannel       []CostShare      `json:"by_channel"`
		Trend           []CostTrendPoint `json:"trend"`
	} `json:"cost"`
	Margin struct {
		Revenue    float64      `json:"revenue"`
		Cost       float64      `json:"cost"`
		Commission float64      `json:"commission"`
		Margin     float64      `json:"margin"`
		MarginRate float64      `json:"margin_rate"`
		Plans      []PlanMargin `json:"plans"`
		Wallet     struct {
			Revenue float64 `json:"revenue"`
			Cost    float64 `json:"cost"`
			Margin  float64 `json:"margin"`
		} `json:"wallet"`
		Vip struct {
			Revenue float64 `json:"revenue"`
			Fee     float64 `json:"fee"`
			Cost    float64 `json:"cost"`
			Margin  float64 `json:"margin"`
		} `json:"vip"`
	} `json:"margin"`
	Utilization struct {
		Buckets  []UtilizationBucket `json:"buckets"`
		Hit5h    float64             `json:"hit_5h"`
		HitWeek  float64             `json:"hit_week"`
		HitMonth float64             `json:"hit_month"`
	} `json:"utilization"`
	Risk struct {
		LossUsers []LossUser `json:"loss_users"`
		// LossUserCount counts all of them; the list is cut.
		LossUserCount int        `json:"-"`
		LossPlans     []LossPlan `json:"loss_plans"`
		TopChannel    struct {
			Name  string  `json:"name"`
			Share float64 `json:"share"`
		} `json:"top_channel"`
		RateLimitedUsers []RateLimitedUser `json:"rate_limited_users"`
	} `json:"risk"`
}

// GetSubscriptionCost computes the cost board for the last days.
func GetSubscriptionCost(days int) (*SubscriptionCost, error) {
	data, err := loadAnalyticsData(days)
	if err != nil {
		return nil, err
	}
	return data.costBoard()
}

func (d *analyticsData) costBoard() (*SubscriptionCost, error) {
	board := &SubscriptionCost{}
	firstDay, lastDay := d.days[0], d.days[len(d.days)-1]
	d.fillScale(board)

	byUser, err := model.SumUsageFacts(firstDay, lastDay, model.UsageBillingSubscription, 0, "day", "user_id", "plan_id")
	if err != nil {
		return nil, err
	}
	periods := map[int][]model.PaidPeriod{}
	for _, sub := range d.subs {
		periods[sub.UserId] = append(periods[sub.UserId], sub.PaidPeriods...)
	}
	costs, planCost, userCost := map[planPeriod]float64{}, map[int]float64{}, map[int]float64{}
	for _, row := range byUser {
		cost := QuotaToUSD(row.Cost)
		board.Cost.Total += cost
		board.Cost.UnknownRequests += row.CostUnknown
		// An upgrade or a change of period moves the income of the whole
		// current period, so the cost of its days follows.
		key := planPeriod{row.PlanId, model.BillingPeriodMonth}
		for _, period := range periods[row.UserId] {
			if model.UsageDay(period.Start) <= row.Day && row.Day <= model.UsageDay(period.End) {
				key = planPeriod{period.PlanId, period.Period}
			}
		}
		planCost[key.planId] += cost
		userCost[row.UserId] += cost
		costs[key] += cost
	}
	board.Cost.PerUser = ratioOf(board.Cost.Total, float64(len(userCost)))
	board.Cost.ByPlan = costShares(planCost, d.planTitle)

	byModel, err := model.SumUsageFacts(firstDay, lastDay, model.UsageBillingSubscription, 0, "model_name")
	if err != nil {
		return nil, err
	}
	board.Cost.ByModel = []CostShare{}
	for _, row := range byModel {
		board.Cost.ByModel = append(board.Cost.ByModel, CostShare{Name: row.ModelName, Cost: QuotaToUSD(row.Cost), Share: ratioOf(QuotaToUSD(row.Cost), board.Cost.Total)})
	}
	board.Cost.ByModel = topCostShares(board.Cost.ByModel)

	byChannel, err := model.SumUsageFacts(firstDay, lastDay, model.UsageBillingSubscription, 0, "channel_id")
	if err != nil {
		return nil, err
	}
	channelCost, channelIds := map[int]float64{}, []int{}
	for _, row := range byChannel {
		channelCost[row.ChannelId] = QuotaToUSD(row.Cost)
		channelIds = append(channelIds, row.ChannelId)
	}
	channelNames, err := model.GetChannelNames(channelIds)
	if err != nil {
		return nil, err
	}
	board.Cost.ByChannel = costShares(channelCost, func(id int) string { return cmp.Or(channelNames[id], fmt.Sprintf("#%d", id)) })
	if len(board.Cost.ByChannel) > 0 {
		board.Risk.TopChannel.Name, board.Risk.TopChannel.Share = board.Cost.ByChannel[0].Name, board.Cost.ByChannel[0].Share
	}

	if board.Cost.Trend, err = d.costTrend(); err != nil {
		return nil, err
	}
	d.fillMargin(board, costs)
	if err := d.fillWallet(board); err != nil {
		return nil, err
	}
	d.fillLossUsers(board, userCost)
	return board, d.fillUtilization(board)
}

func (d *analyticsData) fillScale(board *SubscriptionCost) {
	board.Scale.Active = len(d.active)
	board.Scale.Plans = []PlanShare{}
	counts := map[int]int{}
	for _, sub := range d.active {
		counts[sub.PlanId]++
		if period := sub.CurrentPeriod(d.now); period != nil {
			board.Scale.Mrr += period.Paid / float64(model.BillingPeriodMonths(period.Period))
		}
	}
	for id, count := range counts {
		board.Scale.Plans = append(board.Scale.Plans, PlanShare{PlanId: id, Title: d.planTitle(id), Active: count, Share: ratioOf(float64(count), float64(len(d.active)))})
	}
	slices.SortFunc(board.Scale.Plans, func(a, b PlanShare) int {
		return cmp.Or(cmp.Compare(b.Active, a.Active), cmp.Compare(a.PlanId, b.PlanId))
	})
}

func costShares(costs map[int]float64, name func(int) string) []CostShare {
	total := sumOf(costs)
	shares := make([]CostShare, 0, len(costs))
	for id, cost := range costs {
		shares = append(shares, CostShare{Id: id, Name: name(id), Cost: cost, Share: ratioOf(cost, total)})
	}
	return topCostShares(shares)
}

func topCostShares(shares []CostShare) []CostShare {
	slices.SortFunc(shares, func(a, b CostShare) int { return cmp.Or(cmp.Compare(b.Cost, a.Cost), cmp.Compare(a.Name, b.Name)) })
	return shares[:min(len(shares), analyticsListLimit)]
}

func (d *analyticsData) costTrend() ([]CostTrendPoint, error) {
	rows, err := model.SumUsageFacts(d.days[0], d.days[len(d.days)-1], model.UsageBillingSubscription, 0, "day")
	if err != nil {
		return nil, err
	}
	costs := make(map[string]float64, len(rows))
	for _, row := range rows {
		costs[row.Day] = QuotaToUSD(row.Cost)
	}
	trend := make([]CostTrendPoint, 0, len(d.days))
	for index, day := range d.days {
		start, end := d.dayRange(index)
		trend = append(trend, CostTrendPoint{Day: day, Cost: costs[day], Revenue: sumOf(d.revenue(start, end))})
	}
	return trend, nil
}

func (d *analyticsData) dayRange(index int) (int64, int64) {
	start := model.UsageDayStart(d.now, len(d.days)-1-index)
	return start, min(time.Unix(start, 0).AddDate(0, 0, 1).Unix(), d.to)
}

func (d *analyticsData) fillMargin(board *SubscriptionCost, costs map[planPeriod]float64) {
	margin := &board.Margin
	revenue, commission := d.revenue(d.from, d.to), d.commission(d.from, d.to)
	keys := map[planPeriod]struct{}{}
	for _, values := range []map[planPeriod]float64{revenue, commission, costs} {
		for key := range values {
			keys[key] = struct{}{}
		}
	}
	margin.Plans = []PlanMargin{}
	planMargins := map[int]float64{}
	for key := range keys {
		row := PlanMargin{PlanId: key.planId, Title: d.planTitle(key.planId), Period: key.period, Revenue: revenue[key], Cost: costs[key], Commission: commission[key]}
		row.Margin = row.Revenue - row.Cost - row.Commission
		row.MarginRate = marginRate(row.Margin, row.Revenue)
		planMargins[key.planId] += row.Margin
		margin.Plans = append(margin.Plans, row)
	}
	slices.SortFunc(margin.Plans, func(a, b PlanMargin) int {
		return cmp.Or(cmp.Compare(a.PlanId, b.PlanId), cmp.Compare(slices.Index(model.BillingPeriods, a.Period), slices.Index(model.BillingPeriods, b.Period)))
	})
	margin.Revenue, margin.Cost, margin.Commission = sumOf(revenue), board.Cost.Total, sumOf(commission)
	margin.Margin = margin.Revenue - margin.Cost - margin.Commission
	margin.MarginRate = marginRate(margin.Margin, margin.Revenue)
	board.Risk.LossPlans = []LossPlan{}
	for id, value := range planMargins {
		if value < 0 {
			board.Risk.LossPlans = append(board.Risk.LossPlans, LossPlan{PlanId: id, Title: d.planTitle(id), Margin: value})
		}
	}
	slices.SortFunc(board.Risk.LossPlans, func(a, b LossPlan) int { return cmp.Compare(a.Margin, b.Margin) })
}

// marginRate is negative without revenue when something was spent.
func marginRate(margin, revenue float64) float64 {
	if revenue <= 0 {
		if margin < 0 {
			return -1
		}
		return 0
	}
	return margin / revenue
}

// fillWallet reports pay-as-you-go and VIP members apart from subscriptions.
func (d *analyticsData) fillWallet(board *SubscriptionCost) error {
	rows, err := model.SumUsageFacts(d.days[0], d.days[len(d.days)-1], model.UsageBillingWallet, 0, "user_id")
	if err != nil {
		return err
	}
	vips, err := model.ActiveVipUsers(d.from)
	if err != nil {
		return err
	}
	wallet, vip := &board.Margin.Wallet, &board.Margin.Vip
	for _, row := range rows {
		if vips[row.UserId] {
			vip.Revenue += QuotaToUSD(float64(row.Quota))
			vip.Cost += QuotaToUSD(row.Cost)
		} else {
			wallet.Revenue += QuotaToUSD(float64(row.Quota))
			wallet.Cost += QuotaToUSD(row.Cost)
		}
	}
	orders, err := model.ListPaidOrdersBetween(d.from-prepaidDays*secondsPerDay, d.to)
	if err != nil {
		return err
	}
	paidUntil := map[int]int64{}
	for _, order := range orders {
		if order.OrderType == model.OrderTypeVip {
			start := max(order.CompleteTime, paidUntil[order.UserId])
			end := model.AddBillingPeriod(start, order.Period)
			paidUntil[order.UserId] = end
			vip.Fee += model.PaidPeriod{Start: start, End: end, Paid: order.Money}.Amortized(d.from, d.to, end)
		}
	}
	wallet.Margin = wallet.Revenue - wallet.Cost
	vip.Margin = vip.Revenue + vip.Fee - vip.Cost
	return nil
}

func (d *analyticsData) fillLossUsers(board *SubscriptionCost, userCost map[int]float64) {
	board.Risk.LossUsers = []LossUser{}
	paid, titles, everPaid := map[int]float64{}, map[int]string{}, map[int]bool{}
	for _, sub := range d.subs {
		titles[sub.UserId] = sub.Terms.Title
		everPaid[sub.UserId] = everPaid[sub.UserId] || sub.PaidTotal > 0
		for _, period := range sub.PaidPeriods {
			paid[sub.UserId] += period.Amortized(d.from, d.to, sub.EndTime)
		}
	}
	for userId, cost := range userCost {
		if everPaid[userId] && cost > paid[userId] {
			board.Risk.LossUsers = append(board.Risk.LossUsers, LossUser{
				UserId: userId, Username: d.names[userId], PlanTitle: titles[userId], Paid: paid[userId], Cost: cost, Loss: cost - paid[userId],
			})
		}
	}
	slices.SortFunc(board.Risk.LossUsers, func(a, b LossUser) int { return cmp.Or(cmp.Compare(b.Loss, a.Loss), cmp.Compare(a.UserId, b.UserId)) })
	board.Risk.LossUserCount = len(board.Risk.LossUsers)
	board.Risk.LossUsers = board.Risk.LossUsers[:min(len(board.Risk.LossUsers), analyticsListLimit)]
}

func (d *analyticsData) fillUtilization(board *SubscriptionCost) error {
	usage := &board.Utilization
	usage.Buckets = []UtilizationBucket{{Label: "0-20%"}, {Label: "20-40%"}, {Label: "40-60%"}, {Label: "60-80%"}, {Label: "80-100%"}}
	active := map[int]bool{}
	for _, sub := range d.active {
		active[sub.UserId] = true
		windows := sub.Windows(d.now)
		// The month window counts; a plan without one is judged by its longest
		// limited window.
		for _, window := range slices.Backward(windows) {
			if window.Limit > 0 {
				usage.Buckets[min(int(window.Ratio*5), len(usage.Buckets)-1)].Users++
				break
			}
		}
	}
	rows, err := model.GetUsageDaysOf(0, d.days[0])
	if err != nil {
		return err
	}
	hits5h, hitsWeek, hitsMonth, limited := map[int]bool{}, map[int]bool{}, map[int]bool{}, map[int]int64{}
	for _, row := range rows {
		limited[row.UserId] += row.RateLimited
		if !active[row.UserId] {
			continue
		}
		if row.Hits5h > 0 {
			hits5h[row.UserId] = true
		}
		if row.HitsWeek > 0 {
			hitsWeek[row.UserId] = true
		}
		if row.HitsMonth > 0 {
			hitsMonth[row.UserId] = true
		}
	}
	total := float64(len(active))
	usage.Hit5h, usage.HitWeek, usage.HitMonth = ratioOf(float64(len(hits5h)), total), ratioOf(float64(len(hitsWeek)), total), ratioOf(float64(len(hitsMonth)), total)
	board.Risk.RateLimitedUsers = []RateLimitedUser{}
	for userId, count := range limited {
		if count > 0 {
			board.Risk.RateLimitedUsers = append(board.Risk.RateLimitedUsers, RateLimitedUser{UserId: userId, Username: d.names[userId], Count: count})
		}
	}
	slices.SortFunc(board.Risk.RateLimitedUsers, func(a, b RateLimitedUser) int {
		return cmp.Or(cmp.Compare(b.Count, a.Count), cmp.Compare(a.UserId, b.UserId))
	})
	board.Risk.RateLimitedUsers = board.Risk.RateLimitedUsers[:min(len(board.Risk.RateLimitedUsers), analyticsListLimit)]
	return nil
}

type GrowthPoint struct {
	Day     string `json:"day"`
	New     int    `json:"new"`
	Renew   int    `json:"renew"`
	Upgrade int    `json:"upgrade"`
	Convert int    `json:"convert"`
	Churn   int    `json:"churn"`
}

type PlanGrowth struct {
	PlanId int    `json:"plan_id"`
	Title  string `json:"title"`
	Net    int    `json:"net"`
}

type ExpiringUser struct {
	UserId    int    `json:"user_id"`
	Username  string `json:"username"`
	PlanTitle string `json:"plan_title"`
	EndTime   int64  `json:"end_time"`
	DaysLeft  int64  `json:"days_left"`
}

type RevenuePoint struct {
	Day     string  `json:"day"`
	Revenue float64 `json:"revenue"`
	Margin  float64 `json:"margin"`
}

type PeriodRevenue struct {
	Period  string  `json:"period"`
	Revenue float64 `json:"revenue"`
	Share   float64 `json:"share"`
}

// AnalyticsConclusion is a rule that applies. The console writes the text for
// the code in the user's language.
type AnalyticsConclusion struct {
	Level  string         `json:"level"`
	Code   string         `json:"code"`
	Params map[string]any `json:"params"`
}

// SubscriptionAnalytics describes growth, expiry and income. Amounts are USD.
type SubscriptionAnalytics struct {
	Growth struct {
		New     int           `json:"new"`
		Renew   int           `json:"renew"`
		Upgrade int           `json:"upgrade"`
		Convert int           `json:"convert"`
		Churn   int           `json:"churn"`
		Trend   []GrowthPoint `json:"trend"`
		Plans   []PlanGrowth  `json:"plans"`
	} `json:"growth"`
	Expiry struct {
		In7Days     int            `json:"in_7_days"`
		In30Days    int            `json:"in_30_days"`
		RenewalRate float64        `json:"renewal_rate"`
		Users       []ExpiringUser `json:"users"`
	} `json:"expiry"`
	Revenue struct {
		Total   float64         `json:"total"`
		Margin  float64         `json:"margin"`
		PerUser float64         `json:"per_user"`
		Trend   []RevenuePoint  `json:"trend"`
		Periods []PeriodRevenue `json:"periods"`
	} `json:"revenue"`
	Conclusions []AnalyticsConclusion `json:"conclusions"`
}

// GetSubscriptionAnalytics computes the analytics of the last days.
func GetSubscriptionAnalytics(days int) (*SubscriptionAnalytics, error) {
	data, err := loadAnalyticsData(days)
	if err != nil {
		return nil, err
	}
	board, err := data.costBoard()
	if err != nil {
		return nil, err
	}
	report := &SubscriptionAnalytics{}
	if err := data.fillGrowth(report); err != nil {
		return nil, err
	}
	data.fillExpiry(report)
	data.fillRevenue(report, board)
	data.conclude(report, board)
	return report, nil
}

func (d *analyticsData) fillGrowth(report *SubscriptionAnalytics) error {
	growth := &report.Growth
	growth.Trend, growth.Plans = make([]GrowthPoint, len(d.days)), []PlanGrowth{}
	position := make(map[string]int, len(d.days))
	for index, day := range d.days {
		growth.Trend[index].Day, position[day] = day, index
	}
	orders, err := model.ListPaidOrdersBetween(d.from, d.to+1)
	if err != nil {
		return err
	}
	net := map[int]int{}
	// A subscription opens on the plan its first upgrade left.
	openedOn := make([]int, len(d.subs))
	for index, sub := range d.subs {
		openedOn[index] = sub.PlanId
	}
	for _, order := range slices.Backward(orders) {
		if order.OrderType != model.OrderTypeUpgrade {
			continue
		}
		for index, sub := range d.subs {
			if sub.UserId == order.UserId && sub.StartTime <= order.CompleteTime && order.CompleteTime < sub.EndTime {
				openedOn[index] = order.FromPlanId
			}
		}
	}
	for index, sub := range d.subs {
		if sub.StartTime >= d.from {
			net[openedOn[index]]++
		}
		if sub.EndTime <= d.to {
			net[sub.PlanId]--
		}
	}
	for _, order := range orders {
		index, ok := position[model.UsageDay(order.CompleteTime)]
		if !ok {
			continue
		}
		switch order.OrderType {
		case "", model.OrderTypeNew:
			growth.New++
			growth.Trend[index].New++
		case model.OrderTypeRenew:
			growth.Renew++
			growth.Trend[index].Renew++
		case model.OrderTypeUpgrade:
			growth.Upgrade++
			growth.Trend[index].Upgrade++
			net[order.PlanId]++
			net[order.FromPlanId]--
		case model.OrderTypeConvert:
			growth.Convert++
			growth.Trend[index].Convert++
		}
	}
	returned := map[int]bool{}
	for _, sub := range d.active {
		returned[sub.UserId] = true
	}
	for _, sub := range d.subs {
		if sub.EndTime > d.to || returned[sub.UserId] {
			continue
		}
		index, ok := position[model.UsageDay(sub.EndTime)]
		if !ok {
			continue
		}
		growth.Churn++
		growth.Trend[index].Churn++
	}
	for id, value := range net {
		if id > 0 {
			growth.Plans = append(growth.Plans, PlanGrowth{PlanId: id, Title: d.planTitle(id), Net: value})
		}
	}
	slices.SortFunc(growth.Plans, func(a, b PlanGrowth) int { return cmp.Or(cmp.Compare(b.Net, a.Net), cmp.Compare(a.PlanId, b.PlanId)) })
	return nil
}

func (d *analyticsData) fillExpiry(report *SubscriptionAnalytics) {
	expiry := &report.Expiry
	expiry.Users = []ExpiringUser{}
	for _, sub := range d.active {
		left := (sub.EndTime - d.now + secondsPerDay - 1) / secondsPerDay
		if left > 30 {
			continue
		}
		expiry.In30Days++
		if left <= 7 {
			expiry.In7Days++
		}
		expiry.Users = append(expiry.Users, ExpiringUser{UserId: sub.UserId, Username: d.names[sub.UserId], PlanTitle: sub.Terms.Title, EndTime: sub.EndTime, DaysLeft: left})
	}
	slices.SortFunc(expiry.Users, func(a, b ExpiringUser) int {
		return cmp.Or(cmp.Compare(a.EndTime, b.EndTime), cmp.Compare(a.UserId, b.UserId))
	})
	expiry.Users = expiry.Users[:min(len(expiry.Users), 50)]
	stayed := report.Growth.Renew + report.Growth.Convert
	expiry.RenewalRate = ratioOf(float64(stayed), float64(stayed+report.Growth.Churn))
}

func (d *analyticsData) fillRevenue(report *SubscriptionAnalytics, board *SubscriptionCost) {
	revenue := &report.Revenue
	revenue.Total, revenue.Margin = board.Margin.Revenue, board.Margin.Margin
	revenue.PerUser = ratioOf(revenue.Total, float64(len(d.active)))
	revenue.Trend = make([]RevenuePoint, 0, len(d.days))
	for index, point := range board.Cost.Trend {
		start, end := d.dayRange(index)
		revenue.Trend = append(revenue.Trend, RevenuePoint{Day: point.Day, Revenue: point.Revenue, Margin: point.Revenue - point.Cost - sumOf(d.commission(start, end))})
	}
	byPeriod := map[string]float64{}
	for key, value := range d.revenue(d.from, d.to) {
		byPeriod[key.period] += value
	}
	revenue.Periods = []PeriodRevenue{}
	for _, period := range model.BillingPeriods {
		revenue.Periods = append(revenue.Periods, PeriodRevenue{Period: period, Revenue: byPeriod[period], Share: ratioOf(byPeriod[period], revenue.Total)})
	}
}

func percentText(value float64) string { return fmt.Sprintf("%.1f%%", value*100) }

// conclude applies the fixed rules that turn the figures into conclusions.
func (d *analyticsData) conclude(report *SubscriptionAnalytics, board *SubscriptionCost) {
	report.Conclusions = []AnalyticsConclusion{}
	add := func(level, code string, params map[string]any) {
		report.Conclusions = append(report.Conclusions, AnalyticsConclusion{Level: level, Code: code, Params: params})
	}
	if len(d.active) == 0 && board.Margin.Revenue == 0 {
		add("info", "no_data", map[string]any{})
		return
	}
	revenueByPlan, marginByPlan := map[int]float64{}, map[int]float64{}
	for _, row := range board.Margin.Plans {
		revenueByPlan[row.PlanId] += row.Revenue
		marginByPlan[row.PlanId] += row.Margin
	}
	for _, plan := range board.Risk.LossPlans {
		add("critical", "plan_negative_margin", map[string]any{"plan": plan.Title, "rate": percentText(marginRate(marginByPlan[plan.PlanId], revenueByPlan[plan.PlanId]))})
	}
	if count := board.Risk.LossUserCount; count > 0 {
		add("warning", "loss_users", map[string]any{"count": count})
	}
	if share := ratioOf(float64(report.Expiry.In30Days), float64(len(d.active))); report.Expiry.In30Days >= 5 && share >= 0.5 {
		add("warning", "expiry_concentration", map[string]any{"count": report.Expiry.In30Days, "share": percentText(share)})
	}
	if report.Growth.Churn+report.Growth.Renew+report.Growth.Convert >= 5 && report.Expiry.RenewalRate < 0.5 {
		add("warning", "low_renewal_rate", map[string]any{"rate": percentText(report.Expiry.RenewalRate)})
	}
	if board.Risk.TopChannel.Share >= 0.7 {
		add("warning", "channel_concentration", map[string]any{"channel": board.Risk.TopChannel.Name, "share": percentText(board.Risk.TopChannel.Share)})
	}
	if hits := max(board.Utilization.Hit5h, board.Utilization.HitWeek, board.Utilization.HitMonth); hits >= 0.2 {
		add("info", "frequent_window_hits", map[string]any{"count": int(math.Round(hits * float64(len(d.active))))})
	}
	// The second half of the range against the first one, without today, which
	// is not over.
	trend := report.Revenue.Trend[:max(len(report.Revenue.Trend)-1, 0)]
	half := len(trend) / 2
	early, late := 0.0, 0.0
	for index := range half {
		early += trend[index].Revenue
		late += trend[len(trend)-1-index].Revenue
	}
	if early > 0 {
		switch change := late/early - 1; {
		case change >= 0.1:
			add("good", "revenue_growth", map[string]any{"rate": percentText(change)})
		case change <= -0.1:
			add("warning", "revenue_drop", map[string]any{"rate": percentText(-change)})
		}
	}
	if board.Margin.MarginRate >= 0.3 {
		add("good", "healthy_margin", map[string]any{"rate": percentText(board.Margin.MarginRate)})
	}
}
