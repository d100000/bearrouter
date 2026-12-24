package model

import (
	"os"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/QuantumNous/new-api/setting/operation_setting"

	"github.com/glebarez/sqlite"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

const (
	purchaseBasicPlan = 9101
	purchaseProPlan   = 9102
	purchaseInviter   = 9001
	purchaseUser      = 9002
)

// runPurchaseTest runs the test on every configured database, starting with
// two plans, an inviter and a user who has 1000 USD.
func runPurchaseTest(t *testing.T, test func(t *testing.T)) {
	for _, dialect := range []string{"sqlite", "mysql", "postgres"} {
		t.Run(dialect, func(t *testing.T) {
			var driver gorm.Dialector
			switch dialect {
			case "sqlite":
				driver = sqlite.Open(":memory:")
			case "mysql":
				dsn := os.Getenv("TEST_MYSQL_DSN")
				if dsn == "" {
					t.Skip("TEST_MYSQL_DSN is not configured")
				}
				driver = mysql.Open(dsn)
			case "postgres":
				dsn := os.Getenv("TEST_POSTGRES_DSN")
				if dsn == "" {
					t.Skip("TEST_POSTGRES_DSN is not configured")
				}
				driver = postgres.Open(dsn)
			}
			db, err := gorm.Open(driver, &gorm.Config{})
			require.NoError(t, err)
			sqlDB, err := db.DB()
			require.NoError(t, err)
			sqlDB.SetMaxOpenConns(1)
			previousDB, previousLogDB, previousType := DB, LOG_DB, common.MainDatabaseType()
			DB, LOG_DB = db, db
			common.SetMainDatabaseType(common.DatabaseType(dialect))
			initCol()
			tables := append(MembershipTables(), &User{}, &Log{}, &Ability{}, &TopUp{}, &SubscriptionOrder{}, &SubscriptionPreConsumeRecord{}, &SubscriptionPlan{})
			require.NoError(t, db.Migrator().DropTable(tables...))
			require.NoError(t, db.AutoMigrate(tables...))
			t.Cleanup(func() {
				require.NoError(t, db.Migrator().DropTable(tables...))
				DB, LOG_DB = previousDB, previousLogDB
				common.SetMainDatabaseType(previousType)
				initCol()
				InvalidateSubscriptionPlanCache(purchaseBasicPlan)
				InvalidateSubscriptionPlanCache(purchaseProPlan)
				require.NoError(t, sqlDB.Close())
			})
			prices := func(month, quarter, year float64) map[string]operation_setting.PeriodPrice {
				return map[string]operation_setting.PeriodPrice{
					BillingPeriodMonth:   {Price: month, Enabled: true},
					BillingPeriodQuarter: {Price: quarter, Enabled: true},
					BillingPeriodYear:    {Price: year, Enabled: true},
				}
			}
			require.NoError(t, db.Create(&SubscriptionPlan{
				Id: purchaseBasicPlan, Title: "Basic", LevelRank: 1, Enabled: true, PeriodPrices: prices(20, 54, 192),
				Window5hQuota: 1000, WindowWeekQuota: 5000, WindowMonthQuota: 15000, Models: []string{"cheap"}, CommissionRatio: 5,
			}).Error)
			require.NoError(t, db.Create(&SubscriptionPlan{
				Id: purchaseProPlan, Title: "Pro", LevelRank: 2, Enabled: true, PeriodPrices: prices(50, 135, 480),
				Window5hQuota: 3000, WindowWeekQuota: 15000, WindowMonthQuota: 45000, AllModels: true, CommissionRatio: 10,
			}).Error)
			InvalidateSubscriptionPlanCache(purchaseBasicPlan)
			InvalidateSubscriptionPlanCache(purchaseProPlan)
			require.NoError(t, db.Create(&[]Ability{
				{Group: "default", Model: "cheap", ChannelId: 1, Enabled: true},
				{Group: "default", Model: "strong", ChannelId: 1, Enabled: true},
			}).Error)
			require.NoError(t, db.Create(&[]User{
				{Id: purchaseInviter, Username: "inviter", AffCode: "inv1", Status: common.UserStatusEnabled},
				{Id: purchaseUser, Username: "buyer", AffCode: "buy1", Status: common.UserStatusEnabled, InviterId: purchaseInviter, Quota: 1000 * int(common.QuotaPerUnit)},
			}).Error)
			test(t)
		})
	}
}

func TestSubscriptionPurchaseLifecycle(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		steps := []struct {
			name, action, period string
			plan                 int
			amount               float64
			refusal              string
		}{
			{name: "nothing to renew yet", action: OrderTypeRenew, plan: purchaseBasicPlan, period: BillingPeriodMonth, refusal: "You have no active subscription"},
			{name: "new", action: OrderTypeNew, plan: purchaseBasicPlan, period: BillingPeriodMonth, amount: 20},
			{name: "one subscription per user", action: OrderTypeNew, plan: purchaseProPlan, period: BillingPeriodMonth, refusal: "You already have an active subscription. Renew or upgrade it instead"},
			{name: "renew", action: OrderTypeRenew, plan: purchaseBasicPlan, period: BillingPeriodMonth, amount: 20},
			{name: "upgrade pays the difference of both unexpired months", action: OrderTypeUpgrade, plan: purchaseProPlan, period: BillingPeriodMonth, amount: 60},
			{name: "no downgrade", action: OrderTypeUpgrade, plan: purchaseBasicPlan, period: BillingPeriodMonth, refusal: "Only an upgrade to a higher plan is supported"},
			{name: "change to yearly deducts what is paid", action: OrderTypeConvert, plan: purchaseProPlan, period: BillingPeriodYear, amount: 380},
			{name: "no change back to a shorter period", action: OrderTypeConvert, plan: purchaseProPlan, period: BillingPeriodMonth, refusal: "Only a change to a longer billing period is supported"},
		}
		spent := 0.0
		var start int64
		for _, step := range steps {
			quote, err := QuoteSubscription(purchaseUser, step.action, step.plan, step.period)
			if step.refusal != "" {
				require.EqualError(t, err, step.refusal, step.name)
				continue
			}
			require.NoError(t, err, step.name)
			assert.InDelta(t, step.amount, quote.Amount, 0.001, step.name)
			before, err := GetActiveUserSubscription(purchaseUser)
			require.NoError(t, err)

			_, err = PurchaseWithBalance(purchaseUser, step.action, step.plan, step.period, step.amount+1)
			require.ErrorIs(t, err, ErrOrderAmountChanged, step.name)
			order, err := PurchaseWithBalance(purchaseUser, step.action, step.plan, step.period, step.amount)
			require.NoError(t, err, step.name)
			assert.Equal(t, common.TopUpStatusSuccess, order.Status)
			spent += step.amount

			sub, err := GetActiveUserSubscription(purchaseUser)
			require.NoError(t, err)
			require.NotNil(t, sub, step.name)
			switch step.action {
			case OrderTypeNew:
				start = sub.StartTime
				assert.Equal(t, AddBillingPeriod(start, BillingPeriodMonth), sub.EndTime)
				assert.Equal(t, []string{"cheap"}, sub.Terms.Models)
			case OrderTypeRenew:
				assert.Equal(t, AddBillingPeriod(before.EndTime, BillingPeriodMonth), sub.EndTime)
			case OrderTypeUpgrade:
				assert.Equal(t, before.EndTime, sub.EndTime, "an upgrade keeps the expiry")
				assert.Equal(t, purchaseProPlan, sub.PlanId)
				assert.EqualValues(t, 3000, sub.Terms.Window5hQuota)
			case OrderTypeConvert:
				assert.Equal(t, AddBillingPeriod(start, BillingPeriodYear), sub.EndTime)
				assert.Equal(t, BillingPeriodYear, sub.Period)
			}
			var active int64
			require.NoError(t, DB.Model(&UserSubscription{}).Where("user_id = ? AND status = ?", purchaseUser, "active").Count(&active).Error)
			assert.EqualValues(t, 1, active, step.name)
		}

		var buyer, inviter User
		require.NoError(t, DB.First(&buyer, purchaseUser).Error)
		require.NoError(t, DB.First(&inviter, purchaseInviter).Error)
		assert.Equal(t, int((1000-spent)*common.QuotaPerUnit), buyer.Quota)
		// 5% of the two Basic orders, 10% of the two Pro orders.
		wantCommission := int((40*0.05 + 440*0.1) * common.QuotaPerUnit)
		assert.Equal(t, wantCommission, inviter.AffQuota)
		var commissions []SubscriptionCommission
		require.NoError(t, DB.Find(&commissions).Error)
		assert.Len(t, commissions, 4)
	})
}

// A provider may deliver a payment twice, or after the user bought elsewhere.
func TestOnlineSubscriptionOrderIsAppliedOnce(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		for _, tradeNo := range []string{"first", "second"} {
			quote, err := QuoteSubscription(purchaseUser, OrderTypeNew, purchaseBasicPlan, BillingPeriodMonth)
			require.NoError(t, err)
			_, err = quote.CreatePendingOrder(purchaseUser, tradeNo, PaymentMethodStripe, PaymentProviderStripe)
			require.NoError(t, err)
		}
		for range 2 {
			require.NoError(t, CompleteSubscriptionOrder("first", "", PaymentProviderStripe, ""))
		}
		sub, err := GetActiveUserSubscription(purchaseUser)
		require.NoError(t, err)
		require.NotNil(t, sub)
		end := sub.EndTime
		require.ErrorIs(t, CompleteSubscriptionOrder("second", "", PaymentProviderEpay, ""), ErrPaymentMethodMismatch)
		for range 2 {
			require.NoError(t, CompleteSubscriptionOrder("second", "", PaymentProviderStripe, ""))
		}

		sub, err = GetActiveUserSubscription(purchaseUser)
		require.NoError(t, err)
		assert.Equal(t, end, sub.EndTime)
		var orders []SubscriptionOrder
		require.NoError(t, DB.Order("id").Find(&orders).Error)
		require.Len(t, orders, 2)
		assert.Equal(t, common.TopUpStatusSuccess, orders[0].Status)
		assert.Equal(t, OrderStatusCredited, orders[1].Status)
		var buyer, inviter User
		require.NoError(t, DB.First(&buyer, purchaseUser).Error)
		require.NoError(t, DB.First(&inviter, purchaseInviter).Error)
		assert.Equal(t, 1020*int(common.QuotaPerUnit), buyer.Quota, "the unusable payment is credited to the balance once")
		assert.Equal(t, int(common.QuotaPerUnit), inviter.AffQuota, "only the applied order pays commission")
	})
}

func TestVipPurchaseAndWalletRatio(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		saved := config.GlobalConfig.ExportAllConfigs()
		t.Cleanup(func() { require.NoError(t, config.GlobalConfig.LoadFromDB(saved)) })
		require.NoError(t, config.GlobalConfig.LoadFromDB(map[string]string{
			"vip_setting.enabled":       "true",
			"vip_setting.period_prices": `{"month":{"price":10,"enabled":true}}`,
			"vip_setting.discounts":     `[{"model":"strong","ratio":0.8}]`,
		}))

		ratio, _, err := WalletModelRatio(purchaseUser, "strong")
		require.NoError(t, err)
		assert.Equal(t, 1.0, ratio)
		_, err = PurchaseWithBalance(purchaseUser, OrderTypeVip, 0, BillingPeriodMonth, 10)
		require.NoError(t, err)
		first, err := GetUserVip(purchaseUser)
		require.NoError(t, err)
		_, err = PurchaseWithBalance(purchaseUser, OrderTypeVip, 0, BillingPeriodMonth, 10)
		require.NoError(t, err)
		second, err := GetUserVip(purchaseUser)
		require.NoError(t, err)
		assert.Equal(t, AddBillingPeriod(first.EndTime, BillingPeriodMonth), second.EndTime)
		require.NoError(t, ReplaceUserModelRatios(purchaseUser, []UserModelRatio{{UserId: purchaseUser, Model: "cheap", Ratio: 0.5}}))
		for modelName, want := range map[string]float64{"strong": 0.8, "cheap": 0.5, "other": 1} {
			ratio, _, err := WalletModelRatio(purchaseUser, modelName)
			require.NoError(t, err)
			assert.Equal(t, want, ratio, modelName)
		}
		require.NoError(t, StopVip(purchaseUser))
		ratio, _, err = WalletModelRatio(purchaseUser, "strong")
		require.NoError(t, err)
		assert.Equal(t, 1.0, ratio)
		var inviter User
		require.NoError(t, DB.First(&inviter, purchaseInviter).Error)
		assert.Zero(t, inviter.AffQuota, "membership orders pay no commission")
	})
}

// Subscriptions sold before terms existed keep working without any window,
// and the migration that names them can run again.
func TestNameEarlierSubscriptions(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		now := time.Now().Unix()
		require.NoError(t, DB.Create(&UserSubscription{UserId: purchaseUser, PlanId: purchaseBasicPlan, Status: "active", StartTime: now - 100, EndTime: now + 1000}).Error)
		require.NoError(t, DB.Exec("UPDATE user_subscriptions SET terms = NULL").Error)
		sold := UserSubscription{UserId: purchaseInviter, PlanId: purchaseBasicPlan, Status: "active", StartTime: now, EndTime: now + 1000, Terms: SubscriptionTerms{Version: 1, Title: "Old name"}}
		require.NoError(t, DB.Create(&sold).Error)
		for range 2 {
			require.NoError(t, nameEarlierSubscriptions(DB))
		}
		sub, err := GetActiveUserSubscription(purchaseUser)
		require.NoError(t, err)
		assert.Equal(t, "Basic", sub.Terms.Title)
		assert.Zero(t, sub.Terms.Version)
		assert.Nil(t, sub.ExhaustedWindow(1<<40, now))
		assert.True(t, sub.Terms.AllowsModel("anything", false))
		sub, err = GetActiveUserSubscription(purchaseInviter)
		require.NoError(t, err)
		assert.Equal(t, "Old name", sub.Terms.Title)
	})
}

func TestQuotaWindowsRollAndRefuse(t *testing.T) {
	const hour, day = int64(3600), int64(86400)
	start := time.Date(2026, 1, 31, 10, 0, 0, 0, time.Local).Unix()
	newSub := func() UserSubscription {
		return UserSubscription{StartTime: start, EndTime: start + 400*day, Terms: SubscriptionTerms{
			Version: 1, AllModels: true, Window5hQuota: 100, WindowWeekQuota: 250, WindowMonthQuota: 400,
		}}
	}
	tests := []struct {
		name string
		// use lists quota used at an offset from the start.
		use       [][2]int64
		at        int64
		amount    int64
		wantUsed  [3]int64
		wantBlock string
		wantReset int64
	}{
		{name: "the 5-hour window starts with the first request", at: 9 * hour, amount: 1, wantUsed: [3]int64{0, 0, 0}},
		{name: "admitted below the limit", use: [][2]int64{{0, 99}}, at: hour, amount: 50, wantUsed: [3]int64{99, 99, 99}},
		{name: "refused at the limit", use: [][2]int64{{hour, 100}}, at: 2 * hour, amount: 1, wantUsed: [3]int64{100, 100, 100}, wantBlock: QuotaWindow5h, wantReset: start + 6*hour},
		{name: "free again after five hours", use: [][2]int64{{hour, 100}}, at: 6 * hour, amount: 1, wantUsed: [3]int64{0, 100, 100}},
		{name: "a week outlasts the 5-hour window", use: [][2]int64{{0, 100}, {6 * hour, 100}, {12 * hour, 100}}, at: 13 * hour, amount: 1, wantUsed: [3]int64{100, 300, 300}, wantBlock: QuotaWindowWeek, wantReset: start + 7*day},
		{name: "the week restarts on its day", use: [][2]int64{{0, 250}}, at: 7 * day, amount: 1, wantUsed: [3]int64{0, 0, 250}},
		{name: "a month from the 31st ends with February", use: [][2]int64{{0, 400}}, at: 27 * day, amount: 1, wantUsed: [3]int64{0, 0, 400}, wantBlock: QuotaWindowMonth, wantReset: time.Date(2026, 2, 28, 10, 0, 0, 0, time.Local).Unix()},
		{name: "the month restarts", use: [][2]int64{{0, 400}}, at: 28 * day, amount: 1, wantUsed: [3]int64{0, 0, 0}},
		{name: "an estimate above the whole window is admitted", at: hour, amount: 101},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			sub := newSub()
			for _, used := range tt.use {
				sub.addUsage(used[1], start+used[0], start+used[0])
			}
			var used [3]int64
			for index, window := range sub.Windows(start + tt.at) {
				used[index] = window.Used
			}
			assert.Equal(t, tt.wantUsed, used)
			blocked := sub.ExhaustedWindow(tt.amount, start+tt.at)
			if tt.wantBlock == "" {
				assert.Nil(t, blocked)
				return
			}
			require.NotNil(t, blocked)
			assert.Equal(t, tt.wantBlock, blocked.Key)
			assert.Equal(t, tt.wantReset, blocked.ResetAt)
		})
	}

	sub := newSub()
	sub.addUsage(80, start, start)
	later := start + 6*hour
	sub.addUsage(30, later, later)
	sub.addUsage(-80, start, later)
	assert.EqualValues(t, 30, sub.Window5hUsed, "a refund of an earlier window leaves the current one alone")
	assert.EqualValues(t, 30, sub.WindowWeekUsed)
}

// Codes and grants can add a period of another length than the one bought.
func TestUpgradePricesEachPeriodAtItsLength(t *testing.T) {
	for _, tt := range []struct{ name, bought, granted string }{
		{name: "a month and a granted year", bought: BillingPeriodMonth, granted: BillingPeriodYear},
		{name: "a year and a granted month", bought: BillingPeriodYear, granted: BillingPeriodMonth},
	} {
		t.Run(tt.name, func(t *testing.T) {
			runPurchaseTest(t, func(t *testing.T) {
				quote, err := QuoteSubscription(purchaseUser, OrderTypeNew, purchaseBasicPlan, tt.bought)
				require.NoError(t, err)
				_, err = PurchaseWithBalance(purchaseUser, OrderTypeNew, purchaseBasicPlan, tt.bought, quote.Amount)
				require.NoError(t, err)
				_, err = GrantSubscription(purchaseUser, purchaseBasicPlan, tt.granted, OrderTypeGrant)
				require.NoError(t, err)
				quote, err = QuoteSubscription(purchaseUser, OrderTypeUpgrade, purchaseProPlan, tt.bought)
				require.NoError(t, err)
				assert.InDelta(t, 30+288, quote.Amount, 0.001)
				_, err = PurchaseWithBalance(purchaseUser, OrderTypeUpgrade, purchaseProPlan, tt.bought, quote.Amount)
				require.NoError(t, err)
				sub, err := GetActiveUserSubscription(purchaseUser)
				require.NoError(t, err)
				for _, period := range sub.PaidPeriods {
					assert.Equal(t, map[string]float64{BillingPeriodMonth: 50, BillingPeriodYear: 480}[period.Period], period.Price)
				}
			})
		})
	}
}

// What a late payment no longer has to buy goes to the balance, and commission
// is paid on the rest only.
func TestLateOnlineOrderCreditsTheSurplus(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		_, err := PurchaseWithBalance(purchaseUser, OrderTypeNew, purchaseBasicPlan, BillingPeriodMonth, 20)
		require.NoError(t, err)
		quote, err := QuoteSubscription(purchaseUser, OrderTypeConvert, purchaseBasicPlan, BillingPeriodYear)
		require.NoError(t, err)
		require.InDelta(t, 172, quote.Amount, 0.001)
		_, err = quote.CreatePendingOrder(purchaseUser, "late", PaymentMethodStripe, PaymentProviderStripe)
		require.NoError(t, err)
		_, err = PurchaseWithBalance(purchaseUser, OrderTypeRenew, purchaseBasicPlan, BillingPeriodMonth, 20)
		require.NoError(t, err)
		require.NoError(t, CompleteSubscriptionOrder("late", "", PaymentProviderStripe, ""))

		var buyer, inviter User
		require.NoError(t, DB.First(&buyer, purchaseUser).Error)
		require.NoError(t, DB.First(&inviter, purchaseInviter).Error)
		assert.Equal(t, (1000-20-20+20)*int(common.QuotaPerUnit), buyer.Quota)
		assert.Equal(t, int(192*0.05*common.QuotaPerUnit), inviter.AffQuota)
		sub, err := GetActiveUserSubscription(purchaseUser)
		require.NoError(t, err)
		assert.InDelta(t, 192, sub.PaidTotal, 0.001)
	})
}

// A payment for a plan the user may not buy again is not lost.
func TestPurchaseLimitCreditsAPaidOrder(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		quote, err := QuoteSubscription(purchaseUser, OrderTypeNew, purchaseBasicPlan, BillingPeriodMonth)
		require.NoError(t, err)
		_, err = quote.CreatePendingOrder(purchaseUser, "limited", PaymentMethodStripe, PaymentProviderStripe)
		require.NoError(t, err)
		require.NoError(t, DB.Model(&SubscriptionPlan{}).Where("id = ?", purchaseBasicPlan).Update("max_purchase_per_user", 1).Error)
		InvalidateSubscriptionPlanCache(purchaseBasicPlan)
		require.NoError(t, DB.Create(&UserSubscription{UserId: purchaseUser, PlanId: purchaseBasicPlan, Status: "expired", StartTime: 1, EndTime: 2}).Error)
		_, err = QuoteSubscription(purchaseUser, OrderTypeNew, purchaseBasicPlan, BillingPeriodMonth)
		require.EqualError(t, err, "Purchase limit for this plan has been reached")
		require.NoError(t, CompleteSubscriptionOrder("limited", "", PaymentProviderStripe, ""))
		var buyer User
		require.NoError(t, DB.First(&buyer, purchaseUser).Error)
		assert.Equal(t, 1020*int(common.QuotaPerUnit), buyer.Quota)
	})
}

// The terms outlast an outage, and variants follow their base model.
func TestSubscriptionTermsModels(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		saved := config.GlobalConfig.ExportAllConfigs()
		t.Cleanup(func() { require.NoError(t, config.GlobalConfig.LoadFromDB(saved)) })
		require.NoError(t, config.GlobalConfig.LoadFromDB(map[string]string{"subscription_setting.balance_only_models": `["gpt-5"]`}))
		require.NoError(t, DB.Model(&Ability{}).Where("model = ?", "cheap").Update("enabled", false).Error)
		require.NoError(t, DB.Model(&SubscriptionPlan{}).Where("id = ?", purchaseBasicPlan).
			Updates(&SubscriptionPlan{Models: []string{"cheap", "claude-sonnet-4-5", "gpt-5"}}).Error)
		InvalidateSubscriptionPlanCache(purchaseBasicPlan)
		_, err := PurchaseWithBalance(purchaseUser, OrderTypeNew, purchaseBasicPlan, BillingPeriodMonth, 20)
		require.NoError(t, err)
		sub, err := GetActiveUserSubscription(purchaseUser)
		require.NoError(t, err)
		for name, want := range map[string]bool{
			"cheap": true, "claude-sonnet-4-5": true, "claude-sonnet-4-5-thinking": true,
			"gpt-5": false, "gpt-5-high": false, "strong": false,
		} {
			assert.Equal(t, want, sub.Terms.AllowsModel(name, IsBalanceOnlyModel(name)), name)
		}
		everything := SubscriptionTerms{Version: 1, AllModels: true}
		for name, want := range map[string]bool{"strong": true, "gpt-5-high": false, "mj_imagine": false} {
			assert.Equal(t, want, everything.AllowsModel(name, IsBalanceOnlyModel(name)), name)
		}
	})
}

// The refund of a reservation reaches every window that counted it, also when
// another request opened the 5-hour window a moment later.
func TestReservationRefundReachesTheOpenedWindow(t *testing.T) {
	runPurchaseTest(t, func(t *testing.T) {
		_, err := PurchaseWithBalance(purchaseUser, OrderTypeNew, purchaseBasicPlan, BillingPeriodMonth, 20)
		require.NoError(t, err)
		require.NoError(t, DB.Model(&UserSubscription{}).Where("user_id = ?", purchaseUser).
			Updates(map[string]any{"window_5h_start": time.Now().Unix() + 5, "window_5h_used": 1}).Error)
		reservation, err := PreConsumeUserSubscription("request", purchaseUser, "cheap", 0, 900)
		require.NoError(t, err)
		_, err = SettleUserSubscriptionDelta(reservation.UserSubscriptionId, -400, reservation.ReservedAt)
		require.NoError(t, err)
		var sub UserSubscription
		require.NoError(t, DB.First(&sub, reservation.UserSubscriptionId).Error)
		assert.EqualValues(t, 501, sub.Window5hUsed)
		require.NoError(t, RefundSubscriptionPreConsume("request"))
		require.NoError(t, DB.First(&sub, reservation.UserSubscriptionId).Error)
		assert.EqualValues(t, 0, sub.Window5hUsed)
		assert.EqualValues(t, 0, sub.WindowWeekUsed)
	})
}
