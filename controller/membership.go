package controller

import (
	"errors"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// saveSetting stores every field of a setting at once.
func saveSetting(name string, setting any) error {
	fields, err := config.ConfigToMap(setting)
	if err != nil {
		return err
	}
	options := make(map[string]string, len(fields))
	for field, value := range fields {
		options[name+"."+field] = value
	}
	return model.UpdateOptionsBulk(options)
}

func bindUserId(c *gin.Context, param string) (int, bool) {
	id, err := strconv.Atoi(c.Param(param))
	if err != nil || id <= 0 {
		common.ApiErrorT(c, "Invalid user ID")
		return 0, false
	}
	return id, true
}

// ---- VIP ----

// GetVip is public: visitors see what the membership offers.
func GetVip(c *gin.Context) {
	setting := operation_setting.GetVipSetting()
	enabled := setting.Enabled && operation_setting.IsPaymentComplianceConfirmed()
	if !enabled {
		setting = operation_setting.VipSetting{Name: setting.Name, I18n: map[string]operation_setting.VipText{}, PeriodPrices: map[string]operation_setting.PeriodPrice{}, Discounts: []operation_setting.VipDiscount{}}
	}
	active, endTime := false, int64(0)
	if userId := c.GetInt("id"); userId > 0 {
		vip, err := model.GetUserVip(userId)
		if err != nil {
			common.ApiError(c, err)
			return
		}
		active, endTime = vip.Active(common.GetTimestamp()), vip.EndTime
	}
	common.ApiSuccess(c, gin.H{
		"enabled": enabled, "name": setting.Name, "description": setting.Description, "i18n": setting.I18n,
		"period_prices": setting.PeriodPrices, "discounts": setting.Discounts, "active": active, "end_time": endTime,
	})
}

type vipDiscountWarning struct {
	Model     string  `json:"model"`
	Ratio     float64 `json:"ratio"`
	CostRatio float64 `json:"cost_ratio"`
}

// AdminGetVipConfig also names the models whose discounted price is below what
// the most expensive channel charges.
func AdminGetVipConfig(c *gin.Context) {
	setting := operation_setting.GetVipSetting()
	costs, err := model.HighestModelCostRatios()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	warnings := []vipDiscountWarning{}
	for _, discount := range setting.Discounts {
		if cost, ok := costs[discount.Model]; ok && discount.Ratio < cost {
			warnings = append(warnings, vipDiscountWarning{Model: discount.Model, Ratio: discount.Ratio, CostRatio: cost})
		}
	}
	common.ApiSuccess(c, gin.H{
		"enabled": setting.Enabled, "name": setting.Name, "description": setting.Description, "i18n": setting.I18n,
		"period_prices": setting.PeriodPrices, "discounts": setting.Discounts, "warnings": warnings,
	})
}

func AdminUpdateVipConfig(c *gin.Context) {
	var setting operation_setting.VipSetting
	if err := c.ShouldBindJSON(&setting); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	setting.Name = strings.TrimSpace(setting.Name)
	if setting.Name == "" || utf8.RuneCountInString(setting.Name) > 64 || utf8.RuneCountInString(setting.Description) > 4000 {
		common.ApiErrorT(c, "Enter a VIP name of at most 64 characters")
		return
	}
	if err := operation_setting.ValidatePeriodPrices(setting.PeriodPrices, model.BillingPeriods); err != nil {
		common.ApiError(c, err)
		return
	}
	onSale := false
	for _, price := range setting.PeriodPrices {
		onSale = onSale || price.Enabled && price.Price > 0
	}
	if setting.Enabled && !onSale {
		common.ApiErrorT(c, "Enable at least one billing period with a price")
		return
	}
	names := make([]string, 0, len(setting.Discounts))
	for _, discount := range setting.Discounts {
		if discount.Model == "" || slices.Contains(names, discount.Model) {
			common.ApiErrorT(c, "Each model needs its own ratio")
			return
		}
		if !operation_setting.ValidModelRatio(discount.Ratio) || discount.Ratio > 1 {
			common.ApiErrorT(c, "VIP discounts must be between 0.01 and 1")
			return
		}
		names = append(names, discount.Model)
	}
	if setting.I18n == nil {
		setting.I18n = map[string]operation_setting.VipText{}
	}
	if setting.PeriodPrices == nil {
		setting.PeriodPrices = map[string]operation_setting.PeriodPrice{}
	}
	if setting.Discounts == nil {
		setting.Discounts = []operation_setting.VipDiscount{}
	}
	if err := saveSetting("vip_setting", setting); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func AdminListVipUsers(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	if err := model.FlushUsage(); err != nil {
		common.ApiError(c, err)
		return
	}
	rows, total, err := model.ListUserVips(strings.TrimSpace(c.Query("keyword")), c.Query("status"), pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

// maxGrantDays bounds what one administrator action can give away.
const maxGrantDays = 3660

type grantDaysRequest struct {
	Days int `json:"days"`
}

func AdminGrantVip(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	var req grantDaysRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Days < 1 || req.Days > maxGrantDays {
		common.ApiErrorT(c, "Enter between 1 and 3660 days")
		return
	}
	if err := model.GrantVip(userId, req.Days); err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "vip.grant", map[string]any{"target_user_id": userId, "days": req.Days})
	common.ApiSuccess(c, nil)
}

func AdminStopVip(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	if err := model.StopVip(userId); err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "vip.stop", map[string]any{"target_user_id": userId})
	common.ApiSuccess(c, nil)
}

// ---- Models that may consume subscription quota ----

type subscriptionModelRow struct {
	Model    string `json:"model"`
	Eligible bool   `json:"eligible"`
	PlanIds  []int  `json:"plan_ids"`
	// ActiveUsers is how many users can call the model with their subscription.
	ActiveUsers int64 `json:"active_users"`
}

func AdminListSubscriptionModels(c *gin.Context) {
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
	names := model.GetEnabledModels()
	slices.Sort(names)
	rows := make([]subscriptionModelRow, 0, len(names))
	position := make(map[string]int, len(names))
	for index, name := range names {
		position[name] = index
		rows = append(rows, subscriptionModelRow{Model: name, Eligible: !model.IsBalanceOnlyModel(name), PlanIds: []int{}})
	}
	for _, plan := range plans {
		// A balance-only model keeps its place in the plans.
		for _, name := range plan.ResolvedModels(names) {
			if index, ok := position[name]; ok {
				rows[index].PlanIds = append(rows[index].PlanIds, plan.Id)
				rows[index].ActiveUsers += counts[plan.Id]
			}
		}
	}
	common.ApiSuccess(c, rows)
}

// subscriptionModelsMu keeps two changes of the list from losing one.
var subscriptionModelsMu sync.Mutex

func AdminUpdateSubscriptionModel(c *gin.Context) {
	var req struct {
		Model    string `json:"model"`
		Eligible *bool  `json:"eligible"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.Model == "" || len(req.Model) > 191 || req.Eligible == nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	subscriptionModelsMu.Lock()
	defer subscriptionModelsMu.Unlock()
	setting := operation_setting.GetSubscriptionSetting()
	// The slice is shared with the requests that read the setting.
	setting.BalanceOnlyModels = slices.DeleteFunc(slices.Clone(setting.BalanceOnlyModels), func(name string) bool { return name == req.Model })
	if !*req.Eligible {
		setting.BalanceOnlyModels = append(setting.BalanceOnlyModels, req.Model)
	}
	if setting.BalanceOnlyModels == nil {
		setting.BalanceOnlyModels = []string{}
	}
	if err := saveSetting("subscription_setting", setting); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func AdminGetUserModelRatios(c *gin.Context) {
	userId, ok := bindUserId(c, "id")
	if !ok {
		return
	}
	ratios, err := model.GetUserModelRatios(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"ratios": ratios})
}

func AdminUpdateUserModelRatios(c *gin.Context) {
	userId, ok := bindUserId(c, "id")
	if !ok {
		return
	}
	var req struct {
		Ratios []model.UserModelRatio `json:"ratios"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.Ratios) > 500 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if _, err := model.GetUserById(userId, false); err != nil {
		common.ApiError(c, err)
		return
	}
	if err := model.ReplaceUserModelRatios(userId, req.Ratios); err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "user.model_ratios", map[string]any{"target_user_id": userId, "count": len(req.Ratios)})
	common.ApiSuccess(c, nil)
}

// ---- Subscribers ----

func AdminListSubscribers(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	planId, _ := strconv.Atoi(c.Query("plan_id"))
	rows, total, err := service.ListSubscribers(service.SubscriberQuery{
		Keyword: c.Query("keyword"), PlanId: planId, Status: c.Query("status"), Tag: c.Query("tag"),
		Loss: c.Query("loss") == "true", Sort: c.Query("sort"), Desc: c.DefaultQuery("order", "desc") != "asc",
	}, pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(total)
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

func AdminGetSubscriber(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	detail, err := service.GetSubscriberDetail(userId)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		common.ApiSuccess(c, nil)
		return
	}
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, detail)
}

func AdminGetSubscriberDays(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	days, reference, err := service.GetSubscriberDays(userId, c.DefaultQuery("range", "30"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, gin.H{"days": days, "daily_reference": reference})
}

func AdminGrantSubscriber(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok || !requirePaymentCompliance(c) {
		return
	}
	var req struct {
		PlanId int    `json:"plan_id"`
		Period string `json:"period"`
	}
	if err := c.ShouldBindJSON(&req); err != nil || req.PlanId <= 0 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	sub, err := model.GrantSubscription(userId, req.PlanId, req.Period, model.OrderTypeGrant)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "subscription.grant", map[string]any{"target_user_id": userId, "plan_title": sub.Terms.Title, "plan_id": req.PlanId, "period": req.Period})
	common.ApiSuccess(c, nil)
}

func AdminExtendSubscriber(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	var req grantDaysRequest
	if err := c.ShouldBindJSON(&req); err != nil || req.Days < 1 || req.Days > maxGrantDays {
		common.ApiErrorT(c, "Enter between 1 and 3660 days")
		return
	}
	if err := model.UpdateActiveUserSubscription(userId, func(sub *model.UserSubscription, _ int64) error {
		sub.Extend(req.Days)
		return nil
	}); err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "subscription.extend", map[string]any{"target_user_id": userId, "days": req.Days})
	common.ApiSuccess(c, nil)
}

func AdminResetSubscriberWindows(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	var req struct {
		Windows []string `json:"windows"`
	}
	known := []string{model.QuotaWindow5h, model.QuotaWindowWeek, model.QuotaWindowMonth}
	if err := c.ShouldBindJSON(&req); err != nil || len(req.Windows) == 0 ||
		slices.ContainsFunc(req.Windows, func(window string) bool { return !slices.Contains(known, window) }) {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if err := model.UpdateActiveUserSubscription(userId, func(sub *model.UserSubscription, now int64) error {
		sub.ResetWindows(req.Windows, now)
		return nil
	}); err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "subscription.window_reset", map[string]any{"target_user_id": userId, "windows": strings.Join(req.Windows, ", ")})
	common.ApiSuccess(c, nil)
}

func AdminStopSubscriber(c *gin.Context) {
	userId, ok := bindUserId(c, "user_id")
	if !ok {
		return
	}
	sub, err := model.GetActiveUserSubscription(userId)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if sub == nil {
		common.ApiErrorT(c, "This user has no active subscription")
		return
	}
	notice, err := model.AdminInvalidateUserSubscription(sub.Id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAuditFor(c, userId, "subscription.stop", map[string]any{"target_user_id": userId, "plan_title": sub.Terms.Title})
	subscriptionChangeSuccess(c, notice)
}

// analyticsDays reads the range of a board. It has replied when it returns false.
func analyticsDays(c *gin.Context) (int, bool) {
	days, err := strconv.Atoi(c.DefaultQuery("days", "30"))
	if err != nil || !slices.Contains([]int{7, 30, 90}, days) {
		common.ApiErrorT(c, "Invalid parameters")
		return 0, false
	}
	return days, true
}

func AdminGetSubscriptionCost(c *gin.Context) {
	days, ok := analyticsDays(c)
	if !ok {
		return
	}
	board, err := service.GetSubscriptionCost(days)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, board)
}

func AdminGetSubscriptionAnalytics(c *gin.Context) {
	days, ok := analyticsDays(c)
	if !ok {
		return
	}
	report, err := service.GetSubscriptionAnalytics(days)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, report)
}

// ---- Inspection ----

func GetInspectionConfig(c *gin.Context) {
	channels, err := service.ListUsableInspectionChannels()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	setting := operation_setting.GetInspectionSetting()
	common.ApiSuccess(c, gin.H{
		"enabled": setting.Enabled, "channel_id": setting.ChannelId, "model": setting.Model, "run_at": setting.RunAt,
		"window_hours": setting.WindowHours, "retention": setting.Retention, "language": setting.Language, "scopes": setting.Scopes,
		"channels": channels,
	})
}

func UpdateInspectionConfig(c *gin.Context) {
	var setting operation_setting.InspectionSetting
	if err := c.ShouldBindJSON(&setting); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if _, err := time.Parse("15:04", setting.RunAt); err != nil || len(setting.RunAt) != 5 {
		common.ApiErrorT(c, "Enter the start time as HH:MM")
		return
	}
	if setting.WindowHours < 1 || setting.WindowHours > 168 || setting.Retention < 7 || setting.Retention > 90 {
		common.ApiErrorT(c, "The window must be 1 to 168 hours and the retention 7 to 90 reports")
		return
	}
	if !slices.Contains([]string{"zh-CN", "en", "zh-TW"}, setting.Language) || len(setting.Scopes) == 0 ||
		slices.ContainsFunc(setting.Scopes, func(scope string) bool { return !slices.Contains(operation_setting.InspectionScopes, scope) }) {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	// Without a channel the reports are written by rules alone.
	if setting.ChannelId > 0 || setting.Model != "" {
		channels, err := service.ListUsableInspectionChannels()
		if err != nil {
			common.ApiError(c, err)
			return
		}
		if !slices.ContainsFunc(channels, func(channel service.InspectionChannel) bool {
			return channel.Id == setting.ChannelId && slices.Contains(channel.Models, setting.Model)
		}) {
			common.ApiErrorT(c, "Choose an enabled channel and one of its models")
			return
		}
	}
	if err := saveSetting("inspection_setting", setting); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func ListInspectionReports(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	rows, total, err := model.ListInspectionReports(pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

func bindReportId(c *gin.Context) (int, bool) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorT(c, "Invalid ID")
		return 0, false
	}
	return id, true
}

func GetInspectionReport(c *gin.Context) {
	id, ok := bindReportId(c)
	if !ok {
		return
	}
	report, err := model.GetInspectionReport(id)
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, report)
}

func DeleteInspectionReport(c *gin.Context) {
	id, ok := bindReportId(c)
	if !ok {
		return
	}
	if err := model.DeleteInspectionReport(id); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

func RunInspection(c *gin.Context) {
	created, err := service.StartInspection()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !created {
		common.ApiErrorT(c, "An inspection is already running")
		return
	}
	common.ApiSuccess(c, nil)
}
