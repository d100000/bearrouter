package controller

import (
	"slices"
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
	"github.com/gin-gonic/gin"
)

type SubscriptionPlanDTO struct {
	Plan model.SubscriptionPlan `json:"plan"`
	// Models are the models the plan covers today.
	Models     []string `json:"models"`
	ModelCount int      `json:"model_count"`
	// PaymentMethods are the ways to pay that are open now, for visitors.
	PaymentMethods []paymentMethodOption `json:"payment_methods,omitempty"`
	// ActiveCount is the number of subscriptions in force, for administrators.
	ActiveCount *int64 `json:"active_count,omitempty"`
}

// ---- User APIs ----

// GetSubscriptionPlans is public: visitors compare the plans before signing up.
func GetSubscriptionPlans(c *gin.Context) {
	if !operation_setting.IsPaymentComplianceConfirmed() {
		common.ApiSuccess(c, []SubscriptionPlanDTO{})
		return
	}
	plans, err := model.ListSubscriptionPlans(true)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	eligible, err := model.SubscriptionEligibleModels(model.DB)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	result := make([]SubscriptionPlanDTO, 0, len(plans))
	for _, plan := range plans {
		models := plan.ResolvedModels(eligible)
		// Creem sells the shortest period only, so the longest period on sale
		// lists the methods that take every period.
		period := ""
		for _, candidate := range model.BillingPeriods {
			if plan.PeriodPrices[candidate].Enabled {
				period = candidate
			}
		}
		methods := subscriptionPaymentMethods(&model.SubscriptionQuote{
			Action: model.OrderTypeNew, Period: period, Amount: plan.PeriodPrices[period].Price, Plan: &plan,
		})
		for i := range methods {
			// What the gateway collects belongs to a quote.
			methods[i].Charge, methods[i].Currency = 0, ""
		}
		// Payment product IDs and groups are no business of a visitor. The
		// commission stays: the referral page tells every user what they earn.
		plan.StripePriceId, plan.CreemProductId, plan.WaffoPancakeProductId = "", "", ""
		plan.UpgradeGroup, plan.DowngradeGroup = "", ""
		result = append(result, SubscriptionPlanDTO{Plan: plan, Models: models, ModelCount: len(models), PaymentMethods: methods})
	}
	common.ApiSuccess(c, result)
}

func planBrief(plan *model.SubscriptionPlan, terms model.SubscriptionTerms) gin.H {
	return gin.H{"id": plan.Id, "title": plan.Title, "i18n": plan.I18n, "level_rank": terms.LevelRank}
}

func daysLeft(endTime, now int64) int64 {
	const daySeconds = 24 * 60 * 60
	return max((endTime-now+daySeconds-1)/daySeconds, 0)
}

// GetSubscriptionOverview returns everything the console shows about what the
// user can use now.
func GetSubscriptionOverview(c *gin.Context) {
	userId := c.GetInt("id")
	user, err := model.GetUserById(userId, false)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	now := common.GetTimestamp()
	sub, err := model.GetActiveUserSubscription(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	var current gin.H
	if sub != nil {
		if current, err = currentSubscription(sub, now); err != nil {
			common.ApiError(c, err)
			return
		}
	}
	vip, err := model.GetUserVip(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	usedToday, err := model.WalletQuotaUsedToday(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	tokens, err := model.CountUserTokens(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	setting := user.GetSetting()
	common.ApiSuccess(c, gin.H{
		"subscription": current,
		"balance":      user.Quota,
		"balance_usage": gin.H{
			"enabled": service.BalanceUsageEnabled(setting), "daily_limit": setting.BalanceDailyLimit, "used_today": usedToday,
		},
		"vip": gin.H{
			"available": operation_setting.GetVipSetting().Enabled, "active": vip.Active(now),
			"start_time": vip.StartTime, "end_time": vip.EndTime, "period": vip.Period,
		},
		"onboarding": gin.H{"has_key": tokens > 0, "has_subscription": sub != nil, "has_request": user.RequestCount > 0},
	})
}

func currentSubscription(sub *model.UserSubscription, now int64) (gin.H, error) {
	plans, err := model.ListSubscriptionPlans(false)
	if err != nil {
		return nil, err
	}
	index := slices.IndexFunc(plans, func(plan model.SubscriptionPlan) bool { return plan.Id == sub.PlanId })
	plan := model.SubscriptionPlan{Id: sub.PlanId, Title: sub.Terms.Title}
	if index >= 0 {
		plan = plans[index]
	}
	period := sub.Period
	if period == "" {
		period = plan.DefaultPeriod()
	}
	_, renewable := plan.PriceOf(period)
	convert := []string{}
	for _, longer := range model.BillingPeriods[slices.Index(model.BillingPeriods, period)+1:] {
		if _, ok := plan.PriceOf(longer); ok && plan.Enabled {
			convert = append(convert, longer)
		}
	}
	models := sub.Terms.Models
	if sub.Terms.Version == 0 || sub.Terms.AllModels {
		models = coveredModels(sub.Terms)
	}
	return gin.H{
		"id": sub.Id, "plan": planBrief(&plan, sub.Terms), "period": period,
		"start_time": sub.StartTime, "end_time": sub.EndTime, "days_left": daysLeft(sub.EndTime, now),
		"paid_total": sub.PaidTotal, "max_concurrency": sub.Terms.MaxConcurrency, "rpm": sub.Terms.Rpm,
		"all_models": sub.Terms.AllModels || sub.Terms.Version == 0, "models": models,
		"windows": sub.Windows(now), "renew_count": sub.RenewCount, "upgrade_count": sub.UpgradeCount,
		"can_renew": plan.Enabled && renewable,
		"can_upgrade": slices.ContainsFunc(plans, func(higher model.SubscriptionPlan) bool {
			_, sold := higher.PriceOf(period)
			return higher.Enabled && sold && higher.Id != sub.PlanId && higher.LevelRank > sub.Terms.LevelRank
		}),
		"convert_periods": convert,
	}, nil
}

// coveredModels lists the enabled models a subscription pays for today.
func coveredModels(terms model.SubscriptionTerms) []string {
	models := []string{}
	for _, name := range model.GetEnabledModels() {
		if terms.AllowsModel(name, model.IsBalanceOnlyModel(name)) {
			models = append(models, name)
		}
	}
	return models
}

type balanceUsageRequest struct {
	Enabled    *bool `json:"enabled"`
	DailyLimit int   `json:"daily_limit"`
}

// UpdateBalanceUsage turns pay-as-you-go use of the balance on or off.
func UpdateBalanceUsage(c *gin.Context) {
	var req balanceUsageRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Enabled == nil || req.DailyLimit < 0 || int64(req.DailyLimit) > common.MaxWalletQuota {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	user, err := model.GetUserById(c.GetInt("id"), true)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	setting := user.GetSetting()
	service.SetBalanceUsage(&setting, *req.Enabled, req.DailyLimit)
	if err := model.UpdateUserSetting(user.Id, setting); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"enabled": *req.Enabled, "daily_limit": req.DailyLimit})
}

func ListSubscriptionOrders(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	orders, total, err := model.ListSubscriptionOrders(c.GetInt("id"), pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(orders)
	common.ApiSuccess(c, pageInfo)
}

// GetSubscriptionUsageDays returns the user's daily usage, today included.
func GetSubscriptionUsageDays(c *gin.Context) {
	days, err := strconv.Atoi(c.DefaultQuery("days", "30"))
	if err != nil || days < 1 || days > 366 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	now := common.GetTimestamp()
	rows, err := model.GetUsageDays(c.GetInt("id"), model.UsageDayStart(now, days-1), now)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, rows)
}

// ---- Admin APIs ----

func AdminListSubscriptionPlans(c *gin.Context) {
	plans, err := model.ListSubscriptionPlans(false)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	counts, err := model.CountActiveSubscriptionsByPlan()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	eligible, err := model.SubscriptionEligibleModels(model.DB)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	result := make([]SubscriptionPlanDTO, 0, len(plans))
	for _, plan := range plans {
		models := plan.ResolvedModels(eligible)
		result = append(result, SubscriptionPlanDTO{Plan: plan, Models: models, ModelCount: len(models), ActiveCount: common.GetPointer(counts[plan.Id])})
	}
	common.ApiSuccess(c, result)
}

type AdminUpsertSubscriptionPlanRequest struct {
	Plan model.SubscriptionPlan `json:"plan"`
}

// bindSubscriptionPlan reads and checks a plan from the request. It has
// replied when it returns false.
func bindSubscriptionPlan(c *gin.Context) (*model.SubscriptionPlan, bool) {
	var req AdminUpsertSubscriptionPlanRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return nil, false
	}
	plan := &req.Plan
	if err := plan.Validate(); err != nil {
		common.ApiError(c, err)
		return nil, false
	}
	for _, group := range []struct{ name, message string }{
		{plan.UpgradeGroup, "Upgrade group does not exist"}, {plan.DowngradeGroup, "Downgrade group does not exist"},
	} {
		if _, ok := ratio_setting.GetGroupRatioCopy()[group.name]; group.name != "" && !ok {
			common.ApiErrorT(c, group.message)
			return nil, false
		}
	}
	return plan, true
}

func AdminCreateSubscriptionPlan(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}
	plan, ok := bindSubscriptionPlan(c)
	if !ok {
		return
	}
	if err := model.CreateSubscriptionPlan(plan); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, plan)
}

func AdminUpdateSubscriptionPlan(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}
	id, _ := strconv.Atoi(c.Param("id"))
	if id <= 0 {
		common.ApiErrorT(c, "Invalid ID")
		return
	}
	plan, ok := bindSubscriptionPlan(c)
	if !ok {
		return
	}
	plan.Id = id
	if err := model.UpdateSubscriptionPlan(plan); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

type AdminUpdateSubscriptionPlanStatusRequest struct {
	Enabled *bool `json:"enabled"`
}

func AdminUpdateSubscriptionPlanStatus(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}

	id, _ := strconv.Atoi(c.Param("id"))
	if id <= 0 {
		common.ApiErrorT(c, "Invalid ID")
		return
	}
	var req AdminUpdateSubscriptionPlanStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Enabled == nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if err := model.DB.Model(&model.SubscriptionPlan{}).Where("id = ?", id).Update("enabled", *req.Enabled).Error; err != nil {
		common.ApiError(c, err)
		return
	}
	model.InvalidateSubscriptionPlanCache(id)
	common.ApiSuccess(c, nil)
}

type AdminBindSubscriptionRequest struct {
	UserId int `json:"user_id"`
	PlanId int `json:"plan_id"`
}

func AdminBindSubscription(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}

	var req AdminBindSubscriptionRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.UserId <= 0 || req.PlanId <= 0 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	grantDefaultPeriod(c, req.UserId, req.PlanId)
}

// grantDefaultPeriod opens or extends a user's subscription by the shortest
// period of the plan.
func grantDefaultPeriod(c *gin.Context, userId, planId int) {
	plan, err := model.GetSubscriptionPlanById(planId)
	if err != nil {
		common.ApiErrorT(c, "Subscription plan does not exist")
		return
	}
	if _, err := model.GrantSubscription(userId, planId, plan.DefaultPeriod(), model.OrderTypeGrant); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

// subscriptionChangeSuccess replies to an admin subscription change. notice
// tells the admin how the user's group changes, when it does.
func subscriptionChangeSuccess(c *gin.Context, notice *common.Message) {
	if notice == nil {
		common.ApiSuccess(c, nil)
		return
	}
	data := notice.Fields()
	data["message"] = notice.Error()
	common.ApiSuccess(c, data)
}

// ---- Admin: user subscription management ----

func AdminListUserSubscriptions(c *gin.Context) {
	userId, _ := strconv.Atoi(c.Param("id"))
	if userId <= 0 {
		common.ApiErrorT(c, "Invalid user ID")
		return
	}
	subs, err := model.GetAllUserSubscriptions(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, subs)
}

type AdminCreateUserSubscriptionRequest struct {
	PlanId int `json:"plan_id"`
}

type AdminResetSubscriptionRequest struct {
	PlanId           int   `json:"plan_id"`
	AdvanceResetTime *bool `json:"advance_reset_time"`
}

func resolveAdvanceResetTime(value *bool) bool {
	if value == nil {
		return true
	}
	return *value
}

func recordSubscriptionResetUserLogs(c *gin.Context, result *model.SubscriptionResetResult, adminInfo *model.AuditAdminInfo) {
	if result == nil || result.ResetCount == 0 {
		return
	}
	const action = "subscription.user_quota_reset"
	params := map[string]any{"plan_id": result.PlanId, "plan_title": result.PlanTitle}
	operation := model.AuditOperation{Action: action, Params: params}
	content := auditContentEN(action, params)
	for _, userId := range result.AffectedUserIds {
		model.RecordLogWithAdminInfo(userId, model.LogTypeManage, content, adminInfo, &operation, c)
	}
}

// AdminCreateUserSubscription creates a new user subscription from a plan (no payment).
func AdminCreateUserSubscription(c *gin.Context) {
	if !requirePaymentCompliance(c) {
		return
	}

	userId, _ := strconv.Atoi(c.Param("id"))
	if userId <= 0 {
		common.ApiErrorT(c, "Invalid user ID")
		return
	}
	var req AdminCreateUserSubscriptionRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.PlanId <= 0 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	grantDefaultPeriod(c, userId, req.PlanId)
}

func AdminResetUserSubscriptionsByPlan(c *gin.Context) {
	userId, _ := strconv.Atoi(c.Param("id"))
	if userId <= 0 {
		common.ApiErrorT(c, "Invalid user ID")
		return
	}
	var req AdminResetSubscriptionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if req.PlanId <= 0 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	advanceResetTime := resolveAdvanceResetTime(req.AdvanceResetTime)
	result, err := model.AdminResetUserSubscriptionsByPlan(userId, req.PlanId, advanceResetTime)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	recordSubscriptionResetUserLogs(c, result, auditOperatorInfo(c))
	recordManageAuditFor(c, userId, "subscription.user_plan_reset", map[string]any{
		"target_user_id":     userId,
		"plan_id":            result.PlanId,
		"plan_title":         result.PlanTitle,
		"reset_count":        result.ResetCount,
		"user_count":         result.UserCount,
		"advance_reset_time": result.AdvanceResetTime,
	})
	common.ApiSuccess(c, result)
}

func AdminResetPlanSubscriptions(c *gin.Context) {
	planId, _ := strconv.Atoi(c.Param("id"))
	if planId <= 0 {
		common.ApiErrorT(c, "Invalid ID")
		return
	}
	var req AdminResetSubscriptionRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	advanceResetTime := resolveAdvanceResetTime(req.AdvanceResetTime)
	result, err := model.AdminResetPlanSubscriptions(planId, advanceResetTime)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	recordSubscriptionResetUserLogs(c, result, auditOperatorInfo(c))
	common.SysLog(common.LogText("admin reset subscription plan %d quota: reset_count=%d user_count=%d advance_reset_time=%t",
		result.PlanId, result.ResetCount, result.UserCount, result.AdvanceResetTime))
	recordManageAudit(c, "subscription.plan_reset", map[string]any{
		"plan_id":            result.PlanId,
		"plan_title":         result.PlanTitle,
		"reset_count":        result.ResetCount,
		"user_count":         result.UserCount,
		"advance_reset_time": result.AdvanceResetTime,
	})
	common.ApiSuccess(c, result)
}

// AdminInvalidateUserSubscription cancels a user subscription immediately.
func AdminInvalidateUserSubscription(c *gin.Context) {
	subId, _ := strconv.Atoi(c.Param("id"))
	if subId <= 0 {
		common.ApiErrorT(c, "Invalid subscription ID")
		return
	}
	msg, err := model.AdminInvalidateUserSubscription(subId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	subscriptionChangeSuccess(c, msg)
}

// AdminDeleteUserSubscription hard-deletes a user subscription.
func AdminDeleteUserSubscription(c *gin.Context) {
	subId, _ := strconv.Atoi(c.Param("id"))
	if subId <= 0 {
		common.ApiErrorT(c, "Invalid subscription ID")
		return
	}
	msg, err := model.AdminDeleteUserSubscription(subId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	subscriptionChangeSuccess(c, msg)
}
