package service

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	relaycommon "github.com/QuantumNous/new-api/relay/common"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/bytedance/gopkg/util/gopool"
)

const (
	notifyTypeSubscriptionUsage   = "subscription_usage"
	notifyTypeSubscriptionExpiry  = "subscription_expiry"
	notifyTypeSubscriptionBalance = "subscription_balance"

	balanceNoticeMark = "balance"
)

// Days before the end at which a subscription reminds its user to renew.
var expiryReminderDays = []int{1, 3, 7}

// balanceNoticed holds the subscriptions known to have had their notice, so
// that only the first balance charge reads the database.
var balanceNoticed sync.Map

func init() {
	model.OnQuotaWindowAlert = notifyQuotaWindow
}

func notifyQuotaWindow(alert model.QuotaWindowAlert) {
	if alert.Percent >= 100 {
		model.RecordWindowHit(alert.UserId, alert.Window.Key)
	}
	gopool.Go(func() {
		key := i18n.MsgSubscriptionWindowWarning
		if alert.Percent >= 100 {
			key = i18n.MsgSubscriptionWindowExhausted
		}
		sendSubscriptionNotice(alert.UserId, notifyTypeSubscriptionUsage, key, func(lang string) map[string]any {
			return map[string]any{
				"Plan":    alert.PlanTitle,
				"Window":  i18n.Translate(lang, i18n.MsgSubscriptionWindowName+"_"+alert.Window.Key),
				"ResetAt": time.Unix(alert.Window.ResetAt, 0).Format("2006-01-02 15:04"),
			}
		})
	})
}

// notifyFirstBalanceCharge tells a subscriber once per subscription that a
// request was charged to the balance.
func notifyFirstBalanceCharge(info *relaycommon.RelayInfo) {
	subscriptionId := info.Funding.SubscriptionId
	if _, seen := balanceNoticed.LoadOrStore(subscriptionId, true); seen {
		return
	}
	userId, modelName, reason := info.UserId, info.OriginModelName, info.Funding.Reason
	gopool.Go(func() {
		first := false
		err := model.UpdateActiveUserSubscription(userId, func(sub *model.UserSubscription, now int64) error {
			if _, noticed := sub.Alerts[balanceNoticeMark]; noticed || sub.Id != subscriptionId {
				return nil
			}
			if sub.Alerts == nil {
				sub.Alerts = map[string]model.QuotaAlertMark{}
			}
			sub.Alerts[balanceNoticeMark] = model.QuotaAlertMark{Start: now}
			first = true
			return nil
		})
		if err != nil {
			balanceNoticed.Delete(subscriptionId)
			common.SysError(common.LogText("failed to record the balance notice of user %d: %s", userId, err.Error()))
			return
		}
		if first {
			sendSubscriptionNotice(userId, notifyTypeSubscriptionBalance, i18n.MsgSubscriptionBalanceUsed, func(lang string) map[string]any {
				return map[string]any{"Model": modelName, "Reason": i18n.Translate(lang, i18n.MsgSubscriptionReason+"_"+reason)}
			})
		}
	})
}

// sendSubscriptionNotice sends a message in the user's language. The key has a
// "_title" and a "_content" text.
func sendSubscriptionNotice(userId int, kind, key string, values func(lang string) map[string]any) {
	user, err := model.GetUserById(userId, false)
	if err != nil {
		common.SysError(common.LogText("failed to load user %d for a subscription notice: %s", userId, err.Error()))
		return
	}
	setting := user.GetSetting()
	params := values(setting.Language)
	title := i18n.Translate(setting.Language, key+"_title", params)
	content := i18n.Translate(setting.Language, key+"_content", params)
	if setting.NotifyType == "" || setting.NotifyType == dto.NotifyTypeEmail {
		link := strings.TrimRight(system_setting.ServerAddress, "/") + "/subscription"
		content = "<p>" + content + "</p>" + common.EmailButton(i18n.Translate(setting.Language, i18n.MsgSubscriptionNoticeButton), link)
	}
	if err := NotifyUser(userId, user.Email, setting, dto.NewNotify(kind, title, content, nil)); err != nil {
		common.SysError(common.LogText("failed to send a subscription notice to user %d: %s", userId, err.Error()))
	}
}

// remindExpiringSubscriptions reminds users 7, 3 and 1 days before their
// subscription ends. There is no automatic renewal.
func remindExpiringSubscriptions(ctx context.Context) (int, error) {
	now := common.GetTimestamp()
	const daySeconds = 24 * 60 * 60
	subs, err := model.ListExpiringSubscriptions(now, now+int64(expiryReminderDays[len(expiryReminderDays)-1])*daySeconds)
	if err != nil {
		return 0, err
	}
	sent := 0
	for _, sub := range subs {
		if ctx.Err() != nil {
			return sent, ctx.Err()
		}
		due := 0
		for _, days := range expiryReminderDays {
			if sub.EndTime-now <= int64(days)*daySeconds {
				due = days
				break
			}
		}
		if due == 0 || sub.RemindedEnd == sub.EndTime && sub.RemindedDays <= due {
			continue
		}
		claimed, err := model.MarkExpiryReminder(sub, due)
		if err != nil {
			return sent, err
		}
		if !claimed {
			continue
		}
		sent++
		sendSubscriptionNotice(sub.UserId, notifyTypeSubscriptionExpiry, i18n.MsgSubscriptionExpiring, func(string) map[string]any {
			return map[string]any{"Plan": sub.Terms.Title, "Days": due, "EndAt": time.Unix(sub.EndTime, 0).Format("2006-01-02 15:04")}
		})
	}
	return sent, nil
}
