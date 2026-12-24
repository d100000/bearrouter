package service

import (
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const reportDay = int64(24 * 60 * 60)

// setupReports gives two plans: Basic for 28 and Pro for 56 USD a month.
func setupReports(t *testing.T) int64 {
	t.Helper()
	setupSubscriptionSettleTables(t)
	require.NoError(t, model.DB.AutoMigrate(&model.SubscriptionOrder{}, &model.Ability{}))
	tables := []string{"subscription_orders", "subscription_commissions", "usage_facts", "subscription_usage_days", "inspection_reports", "user_subscriptions"}
	clean := func() {
		for _, table := range tables {
			require.NoError(t, model.DB.Exec("DELETE FROM "+table).Error)
		}
	}
	require.NoError(t, model.FlushUsage())
	clean()
	t.Cleanup(clean)
	require.NoError(t, model.DB.Create(&[]model.SubscriptionPlan{{Id: 71, Title: "Basic", LevelRank: 1}, {Id: 72, Title: "Pro", LevelRank: 2}}).Error)
	require.NoError(t, model.PurgeSubscriptionPlanCache())
	return common.GetTimestamp()
}

func usd(amount float64) float64 { return amount * common.QuotaPerUnit }

// An upgrade moves the income of the whole period to the higher plan. The cost
// of the days before it has to follow, or the lower plan looks loss-making.
func TestAnalyticsFollowsAnUpgrade(t *testing.T) {
	now := setupReports(t)
	seedUser(t, 911, 0)
	start := now - 5*reportDay
	require.NoError(t, model.DB.Create(&model.UserSubscription{
		UserId: 911, PlanId: 72, Status: "active", StartTime: start, EndTime: model.AddBillingPeriod(start, model.BillingPeriodMonth),
		Period: model.BillingPeriodMonth, Terms: model.SubscriptionTerms{Version: 1, Title: "Pro"}, PaidTotal: 56,
		PaidPeriods: []model.PaidPeriod{{Start: start, End: model.AddBillingPeriod(start, model.BillingPeriodMonth), Period: model.BillingPeriodMonth, PlanId: 72, Price: 56, Paid: 56}},
	}).Error)
	require.NoError(t, model.DB.Create(&[]model.SubscriptionOrder{
		{UserId: 911, PlanId: 71, TradeNo: "new", OrderType: model.OrderTypeNew, Period: model.BillingPeriodMonth, Money: 28, Status: common.TopUpStatusSuccess, CompleteTime: start},
		{UserId: 911, PlanId: 72, FromPlanId: 71, TradeNo: "up", OrderType: model.OrderTypeUpgrade, Period: model.BillingPeriodMonth, Money: 28, Status: common.TopUpStatusSuccess, CompleteTime: now - 2*reportDay},
	}).Error)
	for planId, at := range map[int]int64{71: now - 4*reportDay, 72: now - reportDay} {
		model.RecordUsage(model.UsageRecord{At: at, UserId: 911, PlanId: planId, Source: BillingSourceSubscription, ModelName: "m", ChannelId: 1, Requests: 1, Quota: int64(usd(1)), Cost: usd(1)})
	}

	board, err := GetSubscriptionCost(14)
	require.NoError(t, err)
	require.Len(t, board.Margin.Plans, 1)
	assert.Equal(t, 72, board.Margin.Plans[0].PlanId)
	assert.InDelta(t, 2, board.Margin.Plans[0].Cost, 0.001)
	assert.Empty(t, board.Risk.LossPlans)

	report, err := GetSubscriptionAnalytics(14)
	require.NoError(t, err)
	assert.Equal(t, 1, report.Growth.New)
	assert.Equal(t, 1, report.Growth.Upgrade)
	net := map[int]int{}
	for _, plan := range report.Growth.Plans {
		net[plan.PlanId] = plan.Net
	}
	assert.Equal(t, map[int]int{71: 0, 72: 1}, net)
}

// A steady income is neither growth nor a drop, although today is not over.
// A renewal bought in advance counts once its period begins.
func TestAnalyticsSteadyIncomeAndPrepaidRenewal(t *testing.T) {
	now := setupReports(t)
	seedUser(t, 912, 0)
	start := now - 10*reportDay
	middle := model.AddBillingPeriod(start, model.BillingPeriodMonth)
	end := model.AddBillingPeriod(middle, model.BillingPeriodMonth)
	require.NoError(t, model.DB.Create(&model.UserSubscription{
		UserId: 912, PlanId: 71, Status: "active", StartTime: start, EndTime: end, Period: model.BillingPeriodMonth,
		Terms: model.SubscriptionTerms{Version: 1, Title: "Basic"}, PaidTotal: 56,
		PaidPeriods: []model.PaidPeriod{
			{Start: start, End: middle, Period: model.BillingPeriodMonth, PlanId: 71, Price: 28, Paid: 28},
			{Start: middle, End: end, Period: model.BillingPeriodMonth, PlanId: 71, Price: 28, Paid: 28},
		},
	}).Error)
	require.NoError(t, model.DB.Create(&[]model.SubscriptionCommission{
		{OrderId: 1, InviteeId: 912, PlanId: 71, OrderType: model.OrderTypeNew, Period: model.BillingPeriodMonth, CommissionQuota: int(usd(3)), CreatedAt: start},
		{OrderId: 2, InviteeId: 912, PlanId: 71, OrderType: model.OrderTypeRenew, Period: model.BillingPeriodMonth, CommissionQuota: int(usd(3)), CreatedAt: start + 60},
	}).Error)

	report, err := GetSubscriptionAnalytics(7)
	require.NoError(t, err)
	for _, conclusion := range report.Conclusions {
		assert.NotContains(t, []string{"revenue_growth", "revenue_drop"}, conclusion.Code)
	}
	board, err := GetSubscriptionCost(7)
	require.NoError(t, err)
	assert.InDelta(t, board.Margin.Revenue*3/28, board.Margin.Commission, 0.001)
}

func TestInspectionScheduleAndFindings(t *testing.T) {
	now := setupReports(t)
	seedUser(t, 913, 0)
	previous := constant.ErrorLogEnabled
	t.Cleanup(func() { constant.ErrorLogEnabled = previous })
	constant.ErrorLogEnabled = false

	last, err := model.LastScheduledInspection()
	require.NoError(t, err)
	assert.Zero(t, last)
	// A manual run does not count, and deleting the report of a scheduled one
	// does not start it again.
	require.NoError(t, model.DB.Create(&[]model.SystemTask{
		{TaskID: "scheduled", Type: model.SystemTaskTypeInspection, Status: model.SystemTaskStatusSucceeded, Payload: `{"trigger":"schedule"}`, CreatedAt: now - 100},
		{TaskID: "manual", Type: model.SystemTaskTypeInspection, Status: model.SystemTaskStatusSucceeded, Payload: `{"trigger":"manual"}`, CreatedAt: now - 50},
	}).Error)
	last, err = model.LastScheduledInspection()
	require.NoError(t, err)
	assert.Equal(t, now-100, last)

	// Yesterday cost ten times a usual day.
	for daysAgo, amount := range []float64{0, 10, 1, 1, 1, 1, 1, 1, 1} {
		model.RecordUsage(model.UsageRecord{At: time.Unix(now, 0).AddDate(0, 0, -daysAgo).Unix(), UserId: 913, Source: BillingSourceWallet, ModelName: "m", Requests: 1, Quota: int64(usd(amount))})
	}
	require.NoError(t, model.FlushUsage())
	run := &inspection{from: now - reportDay, to: now, stats: map[string]any{}}
	require.NoError(t, run.inspectErrors())
	require.NoError(t, run.inspectSubscriptions())
	assert.Equal(t, 1, run.stats["unusual_spenders"])
	require.NotEmpty(t, run.findings)
	assert.Equal(t, "errors", run.findings[0].Scope)
	assert.Equal(t, InspectionLevelInfo, run.findings[0].Level)
}
