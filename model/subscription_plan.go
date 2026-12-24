package model

import (
	"math"
	"slices"
	"strings"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

// planColumns are the columns an administrator edits.
var planColumns = []string{
	"title", "subtitle", "description", "i18n", "level_rank", "recommended", "enabled", "sort_order", "period_prices",
	"window_5h_quota", "window_week_quota", "window_month_quota", "max_concurrency", "rpm", "all_models", "models", "commission_ratio",
	"price_amount", "currency", "duration_unit", "duration_value", "custom_seconds", "stripe_price_id", "creem_product_id",
	"waffo_pancake_product_id", "max_purchase_per_user", "total_amount", "upgrade_group", "downgrade_group",
	"quota_reset_period", "quota_reset_custom_seconds", "allow_balance_pay", "allow_wallet_overflow", "updated_at",
}

// Validate checks an administrator's plan and fills in the derived fields.
func (p *SubscriptionPlan) Validate() error {
	p.Title = strings.TrimSpace(p.Title)
	if p.Title == "" {
		return common.NewMessage("Subscription plan title cannot be empty")
	}
	if utf8.RuneCountInString(p.Title) > 128 || utf8.RuneCountInString(p.Subtitle) > 255 || len(p.Description) > 20000 {
		return common.NewMessage("The plan text is too long")
	}
	if p.PriceAmount < 0 || math.IsNaN(p.PriceAmount) {
		return common.NewMessage("Price cannot be negative")
	}
	if p.PriceAmount > 9999 {
		return common.NewMessage("Price cannot exceed 9999")
	}
	if p.DurationUnit == "" {
		p.DurationUnit = SubscriptionDurationMonth
	}
	if p.DurationValue <= 0 && p.DurationUnit != SubscriptionDurationCustom {
		p.DurationValue = 1
	}
	p.NormalizeDefaults()
	if err := operation_setting.ValidatePeriodPrices(p.PeriodPrices, BillingPeriods); err != nil {
		return err
	}
	if !slices.ContainsFunc(BillingPeriods, func(period string) bool { return p.PeriodPrices[period].Enabled }) {
		return common.NewMessage("Enable at least one billing period")
	}
	if p.Window5hQuota < 0 || p.WindowWeekQuota < 0 || p.WindowMonthQuota < 0 || p.TotalAmount < 0 ||
		max(p.Window5hQuota, p.WindowWeekQuota, p.WindowMonthQuota, p.TotalAmount) > common.MaxWalletQuota {
		return common.NewMessage("Quotas must not be negative or too large")
	}
	if p.MaxConcurrency < 0 || p.Rpm < 0 || p.MaxConcurrency > 100000 || p.Rpm > 1000000 {
		return common.NewMessage("Concurrency and requests per minute must not be negative or too large")
	}
	if math.IsNaN(p.CommissionRatio) || p.CommissionRatio < 0 || p.CommissionRatio > 100 {
		return common.NewMessage("The commission ratio must be between 0 and 100")
	}
	if p.MaxPurchasePerUser < 0 {
		return common.NewMessage("Purchase limit cannot be negative")
	}
	if !p.AllModels && len(p.Models) == 0 {
		return common.NewMessage("Choose at least one model for the plan")
	}
	p.QuotaResetPeriod = NormalizeResetPeriod(p.QuotaResetPeriod)
	if p.QuotaResetPeriod == SubscriptionResetCustom && p.QuotaResetCustomSeconds <= 0 {
		return common.NewMessage("Custom reset cycle must be greater than 0 seconds")
	}
	// The period prices replace the single price; it stays readable for older
	// clients as the price of the shortest period.
	p.Currency = "USD"
	p.PriceAmount = p.PeriodPrices[p.DefaultPeriod()].Price
	p.UpgradeGroup, p.DowngradeGroup = strings.TrimSpace(p.UpgradeGroup), strings.TrimSpace(p.DowngradeGroup)
	return nil
}

// CreateSubscriptionPlan stores a new plan.
func CreateSubscriptionPlan(plan *SubscriptionPlan) error {
	plan.Id = 0
	enabled := plan.Enabled
	if err := DB.Create(plan).Error; err != nil {
		return err
	}
	// The enabled column defaults to true, so GORM skips an explicit false.
	if !enabled {
		plan.Enabled = false
		if err := DB.Model(&SubscriptionPlan{}).Where("id = ?", plan.Id).Update("enabled", false).Error; err != nil {
			return err
		}
	}
	InvalidateSubscriptionPlanCache(plan.Id)
	return nil
}

// UpdateSubscriptionPlan saves an edited plan. Subscriptions already sold keep
// the terms of their purchase.
func UpdateSubscriptionPlan(plan *SubscriptionPlan) error {
	plan.UpdatedAt = common.GetTimestamp()
	if err := DB.Model(&SubscriptionPlan{}).Where("id = ?", plan.Id).Select(planColumns).Updates(plan).Error; err != nil {
		return err
	}
	InvalidateSubscriptionPlanCache(plan.Id)
	return nil
}

// ListSubscriptionPlans returns the plans from the lowest to the highest.
func ListSubscriptionPlans(enabledOnly bool) ([]SubscriptionPlan, error) {
	query := DB.Order("level_rank asc, sort_order desc, id asc")
	if enabledOnly {
		query = query.Where("enabled = ?", true)
	}
	plans := []SubscriptionPlan{}
	err := query.Find(&plans).Error
	return plans, err
}

// CountActiveSubscriptionsByPlan returns the number of subscriptions in force
// for each plan.
func CountActiveSubscriptionsByPlan() (map[int]int64, error) {
	var rows []struct {
		PlanId int
		Total  int64
	}
	if err := DB.Model(&UserSubscription{}).Select("plan_id, COUNT(*) AS total").
		Where("status = ? AND end_time > ?", "active", common.GetTimestamp()).Group("plan_id").Scan(&rows).Error; err != nil {
		return nil, err
	}
	counts := make(map[int]int64, len(rows))
	for _, row := range rows {
		counts[row.PlanId] = row.Total
	}
	return counts, nil
}

// SubscriptionOrderRow is an order as shown to users and administrators.
type SubscriptionOrderRow struct {
	Id              int                 `json:"id"`
	TradeNo         string              `json:"trade_no"`
	OrderType       string              `json:"order_type"`
	PlanId          int                 `json:"plan_id"`
	PlanTitle       string              `json:"plan_title"`
	PlanI18n        map[string]PlanText `json:"plan_i18n"`
	FromPlanId      int                 `json:"from_plan_id"`
	Period          string              `json:"period"`
	Money           float64             `json:"money"`
	PaymentMethod   string              `json:"payment_method"`
	Status          string              `json:"status"`
	CreateTime      int64               `json:"create_time"`
	CompleteTime    int64               `json:"complete_time"`
	CommissionQuota int                 `json:"commission_quota,omitempty"`
}

// ListSubscriptionOrders returns the orders of a user, the newest first.
func ListSubscriptionOrders(userId, offset, limit int) ([]SubscriptionOrderRow, int64, error) {
	var total int64
	if err := DB.Model(&SubscriptionOrder{}).Where("user_id = ?", userId).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var orders []SubscriptionOrder
	if err := DB.Where("user_id = ?", userId).Order("id desc").Offset(offset).Limit(limit).Find(&orders).Error; err != nil {
		return nil, 0, err
	}
	planText, err := SubscriptionPlanTexts()
	if err != nil {
		return nil, 0, err
	}
	rows := make([]SubscriptionOrderRow, 0, len(orders))
	for _, order := range orders {
		row := SubscriptionOrderRow{
			Id: order.Id, TradeNo: order.TradeNo, OrderType: order.OrderType, PlanId: order.PlanId, PlanTitle: order.PlanTitle, FromPlanId: order.FromPlanId,
			Period: order.Period, Money: order.Money, PaymentMethod: order.PaymentMethod, Status: order.Status,
			CreateTime: order.CreateTime, CompleteTime: order.CompleteTime,
		}
		if plan, ok := planText[order.PlanId]; ok {
			row.PlanI18n = plan.I18n
			if row.PlanTitle == "" {
				row.PlanTitle = plan.Title
			}
		}
		if row.OrderType == "" {
			row.OrderType = OrderTypeNew
		}
		rows = append(rows, row)
	}
	return rows, total, nil
}

// SubscriptionPlanTexts returns the title and translations of every plan.
func SubscriptionPlanTexts() (map[int]SubscriptionPlan, error) {
	var plans []SubscriptionPlan
	if err := DB.Select("id", "title", "i18n", "level_rank").Find(&plans).Error; err != nil {
		return nil, err
	}
	texts := make(map[int]SubscriptionPlan, len(plans))
	for _, plan := range plans {
		texts[plan.Id] = plan
	}
	return texts, nil
}
