package service

import (
	"errors"
	"fmt"
	"net/http"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/gin-gonic/gin"
)

// Why the balance pays for a request.
const (
	BillingReasonNoSubscription = "no_subscription"
	BillingReasonQuotaExhausted = "quota_exhausted"
	BillingReasonModelNotInPlan = "model_not_in_plan"
	BillingReasonBalanceOnly    = "balance_only"

	billingPreferenceSubscriptionOnly = "subscription_only"
)

// BalanceUsageEnabled reports whether requests the subscription cannot pay for
// may use the balance. It is on until the user turns it off.
func BalanceUsageEnabled(setting dto.UserSetting) bool {
	return setting.BillingPreference != billingPreferenceSubscriptionOnly
}

// SetBalanceUsage turns the balance on or off for a user.
func SetBalanceUsage(setting *dto.UserSetting, enabled bool, dailyLimit int) {
	setting.BillingPreference = ""
	if !enabled {
		setting.BillingPreference = billingPreferenceSubscriptionOnly
	}
	setting.BalanceDailyLimit = dailyLimit
}

// DecideFunding chooses once per request what pays for it: the subscription
// when it covers the model and has quota in every window, otherwise the
// balance if the user allows it. The decision is made before the price is
// computed because the two have different ratios.
func DecideFunding(c *gin.Context, info *relaycommon.RelayInfo) {
	if info.Funding != nil {
		return
	}
	info.Funding = &relaycommon.RequestFunding{Source: BillingSourceWallet, WalletRatio: 1}
	if info.IsChannelTest || info.UserId <= 0 {
		return
	}
	sub, err := model.GetActiveUserSubscription(info.UserId)
	if err != nil {
		info.Funding.Refusal = types.NewError(err, types.ErrorCodeQueryDataError, types.ErrOptionWithSkipRetry())
		return
	}
	if sub == nil {
		fundFromWallet(info, BillingReasonNoSubscription, nil, nil)
		return
	}
	modelName := info.OriginModelName
	balanceOnly := model.IsBalanceOnlyModel(modelName)
	if !sub.Terms.AllowsModel(modelName, balanceOnly) {
		reason := BillingReasonModelNotInPlan
		if balanceOnly {
			reason = BillingReasonBalanceOnly
		}
		fundFromWallet(info, reason, sub, nil)
		return
	}
	if window := sub.ExhaustedWindow(1, common.GetTimestamp()); window != nil {
		fundFromWallet(info, BillingReasonQuotaExhausted, sub, window)
		return
	}
	info.Funding = &relaycommon.RequestFunding{
		Source: BillingSourceSubscription, WalletRatio: 1, SubscriptionId: sub.Id, PlanId: sub.PlanId, PlanTitle: sub.Terms.Title,
	}
}

// fundFromWallet makes the balance pay, or records the refusal when the user
// turned balance usage off or reached the daily limit.
func fundFromWallet(info *relaycommon.RelayInfo, reason string, sub *model.UserSubscription, window *model.QuotaWindowState) {
	funding := &relaycommon.RequestFunding{Source: BillingSourceWallet, Reason: reason, WalletRatio: 1}
	info.Funding = funding
	if sub != nil {
		funding.SubscriptionId, funding.PlanId, funding.PlanTitle = sub.Id, sub.PlanId, sub.Terms.Title
		if !BalanceUsageEnabled(info.UserSetting) {
			funding.Refusal = subscriptionRefusal(info.OriginModelName, reason, sub.Terms.Title, window)
			model.RecordBlockedRequest(info.UserId)
			return
		}
	}
	if limit := info.UserSetting.BalanceDailyLimit; limit > 0 {
		used, err := model.WalletQuotaUsedToday(info.UserId)
		if err != nil {
			funding.Refusal = types.NewError(err, types.ErrorCodeQueryDataError, types.ErrOptionWithSkipRetry())
			return
		}
		if used >= int64(limit) {
			funding.Refusal = gatewayRefusal(http.StatusTooManyRequests, types.ErrorCodeBalanceDailyLimit,
				fmt.Sprintf("Your daily balance usage limit of %s is reached. Raise it in Console → Subscription → Balance usage, or try again tomorrow.", formatUSD(limit)),
				map[string]any{"model": info.OriginModelName, "limit": limit, "reason": reason})
			model.RecordBlockedRequest(info.UserId)
			return
		}
	}
	ratio, source, err := model.WalletModelRatio(info.UserId, info.OriginModelName)
	if err != nil {
		funding.Refusal = types.NewError(err, types.ErrorCodeQueryDataError, types.ErrOptionWithSkipRetry())
		return
	}
	funding.WalletRatio, funding.WalletRatioSource = ratio, source
}

func formatUSD(quota int) string { return fmt.Sprintf("$%.2f", float64(quota)/common.QuotaPerUnit) }

// gatewayRefusal is an English error the client can also read by code and
// metadata. It is the user's own limit, so no channel is retried or blamed.
func gatewayRefusal(status int, code types.ErrorCode, message string, metadata map[string]any) *types.NewAPIError {
	raw, err := common.Marshal(metadata)
	if err != nil {
		raw = nil
	}
	return types.NewErrorWithStatusCode(errors.New(message), code, status,
		types.ErrOptionWithSkipRetry(), types.ErrOptionWithNoRecordErrorLog(), types.ErrOptionWithMetadata(raw))
}

func subscriptionRefusal(modelName, reason, plan string, window *model.QuotaWindowState) *types.NewAPIError {
	switch reason {
	case BillingReasonBalanceOnly:
		return gatewayRefusal(http.StatusForbidden, types.ErrorCodeBalanceOnlyModel,
			fmt.Sprintf("Model %s cannot use subscription quota and is billed from your balance only. Turn on “Balance usage” in Console → Subscription.", modelName),
			map[string]any{"model": modelName, "plan": plan})
	case BillingReasonQuotaExhausted:
		return gatewayRefusal(http.StatusTooManyRequests, types.ErrorCodeQuotaWindowExhausted,
			fmt.Sprintf("Your %s subscription quota is used up and resets at %s. Turn on “Balance usage” to continue right away, or upgrade your plan.",
				windowName(window.Key), time.Unix(window.ResetAt, 0).UTC().Format(time.RFC3339)),
			map[string]any{"model": modelName, "plan": plan, "window": window.Key, "reset_at": window.ResetAt})
	default:
		return gatewayRefusal(http.StatusForbidden, types.ErrorCodeModelNotInPlan,
			fmt.Sprintf("Model %s is available, but it is not included in your current plan “%s”. Turn on “Balance usage” to use it on a pay-as-you-go basis, or upgrade to a plan that includes it. To turn it on: Console → Subscription → Balance usage.", modelName, plan),
			map[string]any{"model": modelName, "plan": plan})
	}
}

func windowName(key string) string {
	switch key {
	case model.QuotaWindow5h:
		return "5-hour"
	case model.QuotaWindowWeek:
		return "weekly"
	default:
		return "monthly"
	}
}

// insufficientBalance explains why the balance had to pay and what it holds.
func insufficientBalance(info *relaycommon.RelayInfo, balance int) *types.NewAPIError {
	reason, text := BillingReasonNoSubscription, "no subscription"
	if info.Funding != nil && info.Funding.Reason != "" {
		reason = info.Funding.Reason
	}
	switch reason {
	case BillingReasonQuotaExhausted:
		text = "quota used up"
	case BillingReasonModelNotInPlan:
		text = "model not in plan"
	case BillingReasonBalanceOnly:
		text = "balance-only model"
	}
	return gatewayRefusal(http.StatusPaymentRequired, types.ErrorCodeInsufficientBalance,
		fmt.Sprintf("This request is billed from your balance (reason: %s), but your balance of %s is not enough. Top up and try again.", text, formatUSD(balance)),
		map[string]any{"model": info.OriginModelName, "reason": reason, "balance": balance})
}

// KeyModelRestrictedMessage tells that the key's own model list refuses a model.
func KeyModelRestrictedMessage(modelName string) string {
	return fmt.Sprintf("This API key is not allowed to use model %s. Change the key’s model restrictions in Console → API Keys.", modelName)
}

// ModelNotFoundMessage tells that no channel of the site offers a model.
func ModelNotFoundMessage(modelName string) string {
	return fmt.Sprintf("Model %s does not exist. See the Models page for available models.", modelName)
}

// repriceForWallet changes a request that was priced for the subscription to
// the balance. The subscription's factor is 1, so its amounts are the standard
// price and only need the balance's factor.
func repriceForWallet(info *relaycommon.RelayInfo, groupRatio float64, preConsumed int) (int, error) {
	ratio := info.Funding.Ratio(groupRatio)
	price := &info.PriceData
	price.GroupRatioInfo.GroupRatio = ratio
	if price.GroupRatioInfo.HasSpecialRatio {
		price.GroupRatioInfo.GroupSpecialRatio = ratio
	}
	var err error
	if price.Quota, err = common.QuotaFromFloatStrict(float64(price.Quota) * ratio); err != nil {
		return 0, err
	}
	if price.QuotaToPreConsume, err = common.QuotaFromFloatStrict(float64(price.QuotaToPreConsume) * ratio); err != nil {
		return 0, err
	}
	if snapshot := info.TieredBillingSnapshot; snapshot != nil {
		snapshot.GroupRatio = ratio
		if snapshot.EstimatedQuotaAfterGroup, err = common.QuotaRoundStrict(snapshot.EstimatedQuotaBeforeGroup * ratio); err != nil {
			return 0, err
		}
	}
	return common.QuotaFromFloatStrict(float64(preConsumed) * ratio)
}

// UseWalletFunding makes the balance pay for request types that cannot hold a
// subscription reservation.
func UseWalletFunding(info *relaycommon.RelayInfo) *types.NewAPIError {
	if info.Funding != nil {
		return info.Funding.Refusal
	}
	sub, err := model.GetActiveUserSubscription(info.UserId)
	if err != nil {
		return types.NewError(err, types.ErrorCodeQueryDataError, types.ErrOptionWithSkipRetry())
	}
	reason := BillingReasonNoSubscription
	if sub != nil {
		reason = BillingReasonBalanceOnly
	}
	fundFromWallet(info, reason, sub, nil)
	return info.Funding.Refusal
}

// recordMidjourneyUsage adds a charge, or a refund when quota is negative, to
// the daily usage. The request itself is counted without its charge.
func recordMidjourneyUsage(task *model.Midjourney, quota int) {
	model.RecordUsage(model.UsageRecord{
		At: common.GetTimestamp(), UserId: task.UserId, Source: BillingSourceWallet,
		ModelName: CovertMjpActionToModelName(task.Action), ChannelId: task.GetBillingChannelId(), Quota: int64(quota), TokenId: task.TokenId,
	})
}

// recordRequestUsage adds a finished request to the daily usage.
func recordRequestUsage(info *relaycommon.RelayInfo, events []model.OverviewAttemptEvent) {
	if info.IsChannelTest || info.UserId <= 0 {
		return
	}
	final := events[len(events)-1]
	record := model.UsageRecord{
		At: common.GetTimestamp(), UserId: info.UserId, Source: BillingSourceWallet, ModelName: info.OriginModelName,
		ChannelId: final.ChannelID, Requests: 1, TokenId: info.TokenId, ClientIP: info.ClientIP,
	}
	if info.Funding != nil {
		record.Source, record.PlanId = info.Funding.Source, info.Funding.PlanId
	}
	succeeded := false
	for _, event := range events {
		record.Quota += event.RevenueQuota
		record.Cost += event.CostQuota
		succeeded = succeeded || event.Success
		if event.Success && !event.CostKnown {
			record.CostUnknown = 1
		}
	}
	if !succeeded && record.Quota == 0 && record.Cost == 0 {
		return
	}
	model.RecordUsage(record)
	if record.Source == BillingSourceWallet && record.PlanId > 0 && record.Quota > 0 {
		notifyFirstBalanceCharge(info)
	}
}

// recordTaskUsageDelta corrects the daily usage when a task settles at another
// amount than it was charged at submission.
func recordTaskUsageDelta(task *model.Task, delta int) {
	record := model.UsageRecord{
		At: common.GetTimestamp(), UserId: task.UserId, Source: BillingSourceWallet, ModelName: taskModelName(task),
		ChannelId: task.ChannelId, Quota: int64(delta), TokenId: task.PrivateData.TokenId,
	}
	if taskIsSubscription(task) {
		record.Source = BillingSourceSubscription
	}
	if context := task.PrivateData.BillingContext; context != nil {
		record.PlanId = context.PlanId
		if attempt := task.PrivateData.ChannelAttempt; attempt != nil && attempt.CostRatio != nil && context.GroupRatio > 0 {
			record.Cost = float64(delta) / context.GroupRatio * *attempt.CostRatio
		}
	}
	model.RecordUsage(record)
}

func walletBalance(userId int) int {
	balance, err := model.GetUserQuota(userId, false)
	if err != nil {
		common.SysError(common.LogText("failed to read the balance of user %d: %s", userId, err.Error()))
		return 0
	}
	return balance
}

// checkSubscriptionWindows refuses more usage in a long-lived session whose
// subscription ran out in the meantime.
func checkSubscriptionWindows(info *relaycommon.RelayInfo) error {
	sub, err := model.GetActiveUserSubscription(info.UserId)
	if err != nil {
		return err
	}
	if sub == nil {
		return errors.New("no active subscription")
	}
	if window := sub.ExhaustedWindow(1, common.GetTimestamp()); window != nil {
		return fmt.Errorf("the %s subscription quota is used up, limit %s", windowName(window.Key), logger.FormatQuota(int(window.Limit)))
	}
	return nil
}
