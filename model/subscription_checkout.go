package model

import (
	"errors"
	"fmt"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
)

// What an order buys. Orders from before these types existed are empty and
// count as OrderTypeNew. Grant and redeem orders are free records.
const (
	OrderTypeNew     = "new"
	OrderTypeRenew   = "renew"
	OrderTypeUpgrade = "upgrade"
	OrderTypeConvert = "convert"
	OrderTypeVip     = "vip"
	OrderTypeGrant   = "grant"
	OrderTypeRedeem  = "redeem"

	// OrderStatusCredited marks a paid order whose purchase was no longer
	// possible when the payment arrived: the amount went to the wallet.
	OrderStatusCredited = "credited"
)

// ErrOrderAmountChanged is returned when the price shown to the user is not
// the price that applies now.
var ErrOrderAmountChanged error = common.NewMessage("The price has changed. Check the new amount and try again")

// SubscriptionQuote is the price of a purchase and how it is made up, in USD.
type SubscriptionQuote struct {
	Action           string  `json:"action"`
	PlanId           int     `json:"plan_id"`
	Period           string  `json:"period"`
	FromPlanId       int     `json:"from_plan_id"`
	Amount           float64 `json:"amount"`
	AmountQuota      int     `json:"amount_quota"`
	NewPrice         float64 `json:"new_price"`
	OldPrice         float64 `json:"old_price"`
	RemainingPeriods int     `json:"remaining_periods"`
	PaidUnexpired    float64 `json:"paid_unexpired"`
	CurrentEnd       int64   `json:"current_end"`
	NewEnd           int64   `json:"new_end"`

	Plan *SubscriptionPlan `json:"-"`
	sub  *UserSubscription
	vip  *UserVip
}

// QuoteSubscription prices a purchase for the user as of now.
func QuoteSubscription(userId int, action string, planId int, period string) (*SubscriptionQuote, error) {
	return quoteSubscriptionTx(DB, userId, action, planId, period, common.GetTimestamp())
}

func quoteSubscriptionTx(tx *gorm.DB, userId int, action string, planId int, period string, now int64) (*SubscriptionQuote, error) {
	if !ValidBillingPeriod(period) {
		return nil, common.NewMessage("Invalid billing period")
	}
	quote := &SubscriptionQuote{Action: action, PlanId: planId, Period: period}
	var err error
	if action == OrderTypeVip {
		err = quote.priceVip(tx, userId, now)
	} else {
		err = quote.priceSubscription(tx, userId, now)
	}
	if err != nil {
		return nil, err
	}
	quote.AmountQuota, err = calcSubscriptionBalanceQuota(quote.Amount)
	return quote, err
}

func (q *SubscriptionQuote) priceVip(tx *gorm.DB, userId int, now int64) error {
	setting := operation_setting.GetVipSetting()
	price, ok := setting.PeriodPrices[q.Period]
	if !setting.Enabled || !ok || !price.Enabled {
		return common.NewMessage("VIP membership is not on sale for this period")
	}
	vip, err := getUserVipTx(tx, userId)
	if err != nil {
		return err
	}
	q.PlanId, q.vip = 0, vip
	q.NewPrice, q.Amount = price.Price, price.Price
	start := now
	if vip.EndTime > now {
		start, q.CurrentEnd = vip.EndTime, vip.EndTime
	}
	q.NewEnd = AddBillingPeriod(start, q.Period)
	return nil
}

func (q *SubscriptionQuote) priceSubscription(tx *gorm.DB, userId int, now int64) error {
	plan, err := getSubscriptionPlanByIdTx(tx, q.PlanId)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return common.NewMessage("Subscription plan does not exist")
	}
	if err != nil {
		return err
	}
	if !plan.Enabled {
		return common.NewMessage("Subscription plan is not enabled")
	}
	sub, err := activeUserSubscriptionTx(tx, userId, now)
	if err != nil {
		return err
	}
	q.Plan, q.sub = plan, sub
	if q.Action == OrderTypeNew {
		if sub != nil {
			return common.NewMessage("You already have an active subscription. Renew or upgrade it instead")
		}
		price, ok := plan.PriceOf(q.Period)
		if !ok {
			return common.NewMessage("This plan is not sold for this billing period")
		}
		if err := checkPurchaseLimitTx(tx, userId, plan); err != nil {
			return err
		}
		q.NewPrice, q.Amount, q.NewEnd = price, price, AddBillingPeriod(now, q.Period)
		return nil
	}

	if sub == nil {
		return common.NewMessage("You have no active subscription")
	}
	currentPlan, err := getSubscriptionPlanByIdTx(tx, sub.PlanId)
	if err != nil {
		return err
	}
	periods := sub.currentPeriods(currentPlan, now)
	if len(periods) == 0 {
		return common.NewMessage("You have no active subscription")
	}
	q.FromPlanId, q.CurrentEnd = sub.PlanId, sub.EndTime
	if q.Action == OrderTypeUpgrade {
		// An upgrade keeps the billing period of the subscription.
		q.Period = sub.Period
	}
	price, ok := plan.PriceOf(q.Period)
	if !ok {
		return common.NewMessage("This plan is not sold for this billing period")
	}
	q.NewPrice = price
	switch q.Action {
	case OrderTypeRenew:
		if q.PlanId != sub.PlanId || q.Period != sub.Period {
			return common.NewMessage("A renewal keeps the current plan and billing period")
		}
		q.Amount, q.NewEnd = price, AddBillingPeriod(sub.EndTime, q.Period)
	case OrderTypeUpgrade:
		rank := sub.Terms.LevelRank
		if sub.Terms.Version == 0 {
			rank = currentPlan.LevelRank
		}
		if q.PlanId == sub.PlanId || plan.LevelRank <= rank {
			return common.NewMessage("Only an upgrade to a higher plan is supported")
		}
		// Codes and grants can add periods of another length: each is upgraded
		// at the price of its own.
		total, old, higher := decimal.Zero, decimal.Zero, decimal.Zero
		for _, bought := range periods {
			price, ok := plan.PriceOf(bought.Period)
			if !ok {
				return common.NewMessage("This plan is not sold for this billing period")
			}
			total = total.Add(decimal.Max(money(price).Sub(money(bought.Price)), decimal.Zero))
			old = old.Add(money(bought.Price))
			higher = higher.Add(money(price))
		}
		q.RemainingPeriods = len(periods)
		count := decimal.NewFromInt(int64(len(periods)))
		q.OldPrice = old.Div(count).Round(4).InexactFloat64()
		q.NewPrice = higher.Div(count).Round(4).InexactFloat64()
		q.Amount, q.NewEnd = total.InexactFloat64(), sub.EndTime
	case OrderTypeConvert:
		if q.PlanId != sub.PlanId || slices.Index(BillingPeriods, q.Period) <= slices.Index(BillingPeriods, sub.Period) {
			return common.NewMessage("Only a change to a longer billing period is supported")
		}
		paid := decimal.Zero
		for _, bought := range periods {
			paid = paid.Add(money(bought.Paid))
		}
		q.OldPrice, q.RemainingPeriods = periods[0].Price, len(periods)
		q.PaidUnexpired = paid.InexactFloat64()
		q.Amount = decimal.Max(money(price).Sub(paid), decimal.Zero).InexactFloat64()
		q.NewEnd = AddBillingPeriod(periods[0].Start, q.Period)
		if q.NewEnd <= sub.EndTime {
			return common.NewMessage("The longer period would not extend your subscription")
		}
	default:
		return common.NewMessage("Invalid parameters")
	}
	return nil
}

// apply carries out the purchase inside the transaction that priced it. paid
// is the amount received for it.
func (q *SubscriptionQuote) apply(tx *gorm.DB, userId int, paid float64, source string, now int64) (int, error) {
	if q.Action == OrderTypeVip {
		return 0, q.vip.extend(tx, q.NewEnd, q.Period, paid, now)
	}
	if q.Action == OrderTypeNew {
		sub, err := createUserSubscriptionTx(tx, userId, q.Plan, q.Period, paid, source, now)
		if err != nil {
			return 0, err
		}
		return sub.Id, nil
	}
	sub := q.sub
	terms, err := q.Plan.terms(tx)
	if err != nil {
		return 0, err
	}
	sub.PaidTotal = money(sub.PaidTotal).Add(money(paid)).InexactFloat64()
	switch q.Action {
	case OrderTypeRenew:
		// The renewed period is sold on today's terms and starts later.
		sub.PaidPeriods = append(sub.PaidPeriods, PaidPeriod{
			Start: sub.EndTime, End: q.NewEnd, Period: q.Period, PlanId: q.PlanId, Price: q.NewPrice, Paid: paid, Terms: &terms,
		})
		sub.RenewCount++
	case OrderTypeUpgrade:
		sub.roll(now)
		remaining := paid
		for index := range sub.PaidPeriods {
			period := &sub.PaidPeriods[index]
			if period.End <= now {
				continue
			}
			price, _ := q.Plan.PriceOf(period.Period)
			difference := min(max(money(price).Sub(money(period.Price)).InexactFloat64(), 0), remaining)
			remaining = money(remaining).Sub(money(difference)).InexactFloat64()
			period.Paid = money(period.Paid).Add(money(difference)).InexactFloat64()
			period.PlanId, period.Price, period.Terms = q.PlanId, price, nil
		}
		if err := moveSubscriptionPlanTx(tx, sub, q.Plan, now); err != nil {
			return 0, err
		}
		sub.Terms = terms
		sub.UpgradeCount++
	case OrderTypeConvert:
		sub.roll(now)
		current := sub.currentPeriods(q.Plan, now)[0]
		past := slices.DeleteFunc(slices.Clone(sub.PaidPeriods), func(period PaidPeriod) bool { return period.End > now })
		sub.PaidPeriods = append(past, PaidPeriod{
			Start: current.Start, End: q.NewEnd, Period: q.Period, PlanId: q.PlanId, Price: q.NewPrice,
			Paid: money(q.PaidUnexpired).Add(money(paid)).InexactFloat64(),
		})
		sub.Period = q.Period
		sub.Terms = terms
	}
	sub.EndTime = q.NewEnd
	return sub.Id, tx.Save(sub).Error
}

// moveSubscriptionPlanTx points a subscription at a higher plan and moves the
// user to that plan's group when it has one.
func moveSubscriptionPlanTx(tx *gorm.DB, sub *UserSubscription, plan *SubscriptionPlan, now int64) error {
	sub.PlanId = plan.Id
	sub.AmountTotal = plan.TotalAmount
	sub.NextResetTime = calcNextResetTime(time.Unix(now, 0), plan, sub.EndTime)
	sub.DowngradeGroup = strings.TrimSpace(plan.DowngradeGroup)
	group := strings.TrimSpace(plan.UpgradeGroup)
	if group == "" || group == sub.UpgradeGroup {
		return nil
	}
	currentGroup, err := getUserGroupByIdTx(tx, sub.UserId)
	if err != nil {
		return err
	}
	if sub.PrevUserGroup == "" {
		sub.PrevUserGroup = currentGroup
	}
	sub.UpgradeGroup = group
	return tx.Model(&User{}).Where("id = ?", sub.UserId).Update("group", group).Error
}

// newOrder prepares the order row of a quote.
func (q *SubscriptionQuote) newOrder(userId int, tradeNo, method, provider string) *SubscriptionOrder {
	order := &SubscriptionOrder{
		UserId: userId, PlanId: q.PlanId, Money: q.Amount, TradeNo: tradeNo,
		PaymentMethod: method, PaymentProvider: provider, Status: common.TopUpStatusPending,
		CreateTime: common.GetTimestamp(), OrderType: q.Action, Period: q.Period, FromPlanId: q.FromPlanId,
	}
	if q.Plan != nil {
		order.PlanTitle = q.Plan.Title
	} else {
		order.PlanTitle = operation_setting.GetVipSetting().Name
	}
	return order
}

// CreatePendingOrder stores the order of an online payment.
func (q *SubscriptionQuote) CreatePendingOrder(userId int, tradeNo, method, provider string) (*SubscriptionOrder, error) {
	order := q.newOrder(userId, tradeNo, method, provider)
	return order, order.Insert()
}

// PurchaseWithBalance pays a purchase from the wallet. expected is the amount
// the user confirmed.
func PurchaseWithBalance(userId int, action string, planId int, period string, expected float64) (*SubscriptionOrder, error) {
	var order *SubscriptionOrder
	charged := 0
	err := DB.Transaction(func(tx *gorm.DB) error {
		if err := lockSubscriberTx(tx, userId); err != nil {
			return err
		}
		now := common.GetTimestamp()
		quote, err := quoteSubscriptionTx(tx, userId, action, planId, period, now)
		if err != nil {
			return err
		}
		if !money(quote.Amount).Equal(money(expected)) {
			return ErrOrderAmountChanged
		}
		if quote.Plan != nil && quote.Plan.AllowBalancePay != nil && !*quote.Plan.AllowBalancePay {
			return common.NewMessage("This plan does not allow balance redemption")
		}
		if quote.AmountQuota > 0 {
			result := tx.Model(&User{}).Where("id = ? AND quota >= ?", userId, quote.AmountQuota).
				Update("quota", gorm.Expr("quota - ?", quote.AmountQuota))
			if result.Error != nil {
				return result.Error
			}
			if result.RowsAffected == 0 {
				return common.NewMessage("Insufficient balance")
			}
		}
		if _, err := quote.apply(tx, userId, quote.Amount, PaymentMethodBalance, now); err != nil {
			return err
		}
		tradeNo := fmt.Sprintf("SUBBALUSR%dNO%s%d", userId, common.GetRandomString(6), time.Now().UnixNano())
		order = quote.newOrder(userId, tradeNo, PaymentMethodBalance, PaymentProviderBalance)
		order.Status, order.CompleteTime = common.TopUpStatusSuccess, now
		order.ProviderPayload = fmt.Sprintf("charged_quota=%d", quote.AmountQuota)
		if err := tx.Create(order).Error; err != nil {
			return err
		}
		charged = quote.AmountQuota
		return payOrderCommissionTx(tx, order, quote.Plan, quote.Amount)
	})
	if err != nil {
		return nil, err
	}
	if charged > 0 {
		if err := cacheDecrUserQuota(userId, int64(charged)); err != nil {
			common.SysLog(common.LogText("failed to decrease user quota cache after subscription balance purchase: %s", err.Error()))
		}
	}
	refreshSubscriptionUserGroupCache(userId, common.LogText("subscription balance purchase"))
	RecordLog(userId, LogTypeTopup, common.NewMessage("Subscription purchased with balance, plan: {{plan}}, payment amount: {{amount}}, quota deducted: {{quota}}", map[string]any{
		"plan":   order.PlanTitle,
		"amount": fmt.Sprintf("%.2f", order.Money),
		"quota":  charged,
	}))
	return order, nil
}

// completeOrderTx applies a paid online order. What the purchase no longer
// costs goes to the user's wallet, and so does the whole amount when the
// purchase is no longer possible.
func completeOrderTx(tx *gorm.DB, order *SubscriptionOrder, now int64) (creditedQuota int, err error) {
	action, period := order.OrderType, order.Period
	if action == "" {
		plan, err := getSubscriptionPlanByIdTx(tx, order.PlanId)
		if err != nil {
			return 0, err
		}
		action, period = OrderTypeNew, plan.DefaultPeriod()
		order.OrderType, order.Period, order.PlanTitle = action, period, plan.Title
	}
	quote, quoteErr := quoteSubscriptionTx(tx, order.UserId, action, order.PlanId, period, now)
	if quoteErr == nil && money(quote.Amount).LessThanOrEqual(money(order.Money)) {
		if _, err := quote.apply(tx, order.UserId, quote.Amount, "order", now); err != nil {
			return 0, err
		}
		surplus, err := calcSubscriptionBalanceQuota(money(order.Money).Sub(money(quote.Amount)).InexactFloat64())
		if err != nil {
			return 0, err
		}
		if surplus > 0 {
			if err := creditTopUpQuota(tx, order.UserId, surplus, nil); err != nil {
				return 0, err
			}
		}
		order.Status = common.TopUpStatusSuccess
		return surplus, payOrderCommissionTx(tx, order, quote.Plan, quote.Amount)
	}
	// Only a refused purchase becomes wallet credit; a database failure is
	// retried by the payment provider.
	var refusal *common.Message
	if quoteErr != nil && !errors.As(quoteErr, &refusal) {
		return 0, quoteErr
	}
	quota, err := calcSubscriptionBalanceQuota(order.Money)
	if err != nil {
		return 0, err
	}
	if err := creditTopUpQuota(tx, order.UserId, quota, nil); err != nil {
		return 0, err
	}
	order.Status = OrderStatusCredited
	return quota, nil
}

// GrantSubscription opens a free subscription, or adds a free period to the
// same plan. orderType tells an administrator's grant from a redeemed code.
func GrantSubscription(userId, planId int, period, orderType string) (*UserSubscription, error) {
	err := DB.Transaction(func(tx *gorm.DB) error {
		return grantSubscriptionTx(tx, userId, planId, period, orderType)
	})
	if err != nil {
		return nil, err
	}
	refreshSubscriptionUserGroupCache(userId, common.LogText("subscription grant"))
	return GetActiveUserSubscription(userId)
}

func grantSubscriptionTx(tx *gorm.DB, userId, planId int, period, orderType string) error {
	if !ValidBillingPeriod(period) {
		return common.NewMessage("Invalid billing period")
	}
	if err := lockSubscriberTx(tx, userId); err != nil {
		return err
	}
	plan, err := getSubscriptionPlanByIdTx(tx, planId)
	if err != nil {
		return common.NewMessage("Subscription plan does not exist")
	}
	now := common.GetTimestamp()
	sub, err := activeUserSubscriptionTx(lockForUpdate(tx), userId, now)
	if err != nil {
		return err
	}
	switch {
	case sub == nil:
		if _, err := createUserSubscriptionTx(tx, userId, plan, period, 0, orderType, now); err != nil {
			return err
		}
	case sub.PlanId == planId:
		price, _ := plan.PriceOf(period)
		terms, err := plan.terms(tx)
		if err != nil {
			return err
		}
		sub.currentPeriods(plan, now)
		end := AddBillingPeriod(sub.EndTime, period)
		sub.PaidPeriods = append(sub.PaidPeriods, PaidPeriod{Start: sub.EndTime, End: end, Period: period, PlanId: planId, Price: price, Terms: &terms})
		sub.EndTime = end
		if err := tx.Save(sub).Error; err != nil {
			return err
		}
	default:
		return common.NewMessage("This user has an active subscription to another plan. Stop it before opening a new one")
	}
	return tx.Create(&SubscriptionOrder{
		UserId: userId, PlanId: planId, PlanTitle: plan.Title, OrderType: orderType, Period: period,
		TradeNo:       fmt.Sprintf("SUB%sUSR%dNO%s%d", strings.ToUpper(orderType), userId, common.GetRandomString(6), time.Now().UnixNano()),
		PaymentMethod: orderType, PaymentProvider: orderType, Status: common.TopUpStatusSuccess, CreateTime: now, CompleteTime: now,
	}).Error
}

// SubscriptionCommission is the inviter's share of one paid order.
type SubscriptionCommission struct {
	Id        int    `json:"id"`
	OrderId   int    `json:"order_id" gorm:"uniqueIndex"`
	TradeNo   string `json:"trade_no" gorm:"type:varchar(255);not null;default:''"`
	InviterId int    `json:"inviter_id" gorm:"index"`
	InviteeId int    `json:"invitee_id" gorm:"index"`
	PlanId    int    `json:"plan_id" gorm:"index"`
	PlanTitle string `json:"plan_title" gorm:"type:varchar(128);not null;default:''"`
	OrderType string `json:"order_type" gorm:"type:varchar(16);not null;default:''"`
	Period    string `json:"period" gorm:"type:varchar(16);not null;default:''"`
	// Amount is what the invitee paid in USD and RatioBp the share in
	// hundredths of a percent.
	Amount          float64 `json:"amount" gorm:"not null;default:0"`
	RatioBp         int     `json:"-" gorm:"type:int;not null;default:0"`
	CommissionQuota int     `json:"commission_quota" gorm:"type:int;not null;default:0"`
	CreatedAt       int64   `json:"created_at" gorm:"bigint;index"`
}

// payOrderCommissionTx pays the inviter in the transaction that completes the
// order. amount is what the purchase cost. VIP orders (no plan) and free orders
// pay nothing.
func payOrderCommissionTx(tx *gorm.DB, order *SubscriptionOrder, plan *SubscriptionPlan, amount float64) error {
	if plan == nil || amount <= 0 {
		return nil
	}
	ratio := operation_setting.AffiliateRatioBasisPoints(plan.CommissionRatio)
	var buyer User
	if err := tx.Select("id", "inviter_id").Where("id = ?", order.UserId).First(&buyer).Error; err != nil {
		return err
	}
	if ratio == 0 || buyer.InviterId <= 0 || buyer.InviterId == buyer.Id {
		return nil
	}
	quota, err := common.QuotaFromDecimalStrict(money(amount).
		Mul(decimal.NewFromFloat(common.QuotaPerUnit)).
		Mul(decimal.NewFromInt(int64(ratio))).
		Div(decimal.NewFromInt(10000)))
	if err != nil {
		return err
	}
	if quota <= 0 {
		return nil
	}
	result := tx.Model(&User{}).Where("id = ?", buyer.InviterId).Updates(map[string]any{
		"aff_quota":   gorm.Expr("aff_quota + ?", quota),
		"aff_history": gorm.Expr("aff_history + ?", quota),
	})
	if result.Error != nil {
		return result.Error
	}
	if result.RowsAffected == 0 {
		// The inviter's account is gone.
		return nil
	}
	return tx.Create(&SubscriptionCommission{
		OrderId: order.Id, TradeNo: order.TradeNo, InviterId: buyer.InviterId, InviteeId: buyer.Id,
		PlanId: plan.Id, PlanTitle: plan.Title, OrderType: order.OrderType, Period: order.Period,
		Amount: amount, RatioBp: ratio, CommissionQuota: quota, CreatedAt: common.GetTimestamp(),
	}).Error
}
