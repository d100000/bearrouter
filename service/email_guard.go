package service

import (
	"fmt"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

// How a caller showed to be a person.
const (
	HumanCheckNone      = "none"
	HumanCheckTurnstile = "turnstile"
	HumanCheckQuestion  = "question"
	// The question replaced a Turnstile that did not load. The server cannot
	// tell whether that is true, so a network gets half the emails.
	HumanCheckFallback = "fallback"
)

// Signs of abuse.
const (
	EmailRiskSource = "source"
	EmailRiskDomain = "domain"
	EmailRiskStrict = "strict"
)

// Reasons for a site-wide alert.
const (
	emailAlertCodesUnused = "codes_unused"
	emailAlertVolume      = "volume"

	emailAlertLength = time.Hour
	// A code is given this long to be entered before it counts as unused.
	emailCodeGrace = 10 * time.Minute
)

// Mail providers that many unrelated people use. Their domains are not
// limited.
var commonEmailDomains = []string{
	"gmail.com", "outlook.com", "hotmail.com", "live.com", "msn.com", "yahoo.com", "yahoo.co.jp", "ymail.com",
	"icloud.com", "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "gmx.de", "web.de",
	"qq.com", "foxmail.com", "163.com", "126.com", "yeah.net", "sina.com", "sina.cn", "sohu.com", "139.com",
	"189.cn", "wo.cn", "aliyun.com", "naver.com", "daum.net", "mail.ru", "yandex.ru", "yandex.com", "orange.fr",
	"free.fr", "laposte.net", "zoho.com", "fastmail.com",
}

// EmailRefusal tells the caller why no email was sent. It is the same whether
// or not an account uses the address.
type EmailRefusal struct {
	*common.Message
	Code       string
	RetryAfter int64
}

func (r *EmailRefusal) Unwrap() error { return r.Message }

// EmailRequest asks for one email to an address the caller named.
type EmailRequest struct {
	Purpose, Email string
	ClientIP       string
	UserID         int
	Method         string
	// ThirdParty reports whether sign-up with another account is possible.
	ThirdParty bool
}

// EmailPermit allows one account email. Every function that sends one takes a
// permit, and only ReserveAccountEmail issues them, so a new way to send mail
// cannot leave the limits out.
type EmailPermit struct {
	id    int64
	email string
}

func (p *EmailPermit) Email() string { return p.email }

// Failed gives the email back to the address after the mail server refused it.
func (p *EmailPermit) Failed() {
	if err := model.UpdateAccountEmailOutcome(p.id, model.AccountEmailFailed, ""); err != nil {
		common.SysError(common.LogText("failed to record an account email: %s", err.Error()))
	}
}

// Requests on one node are decided one after another. Across nodes two
// requests may both see the other and be refused, never both be sent.
var emailGuardMutex sync.Mutex

// ReserveAccountEmail applies the limits of the address, the network and the
// site, and records the decision. A refusal is an *EmailRefusal.
func ReserveAccountEmail(request EmailRequest) (*EmailPermit, error) {
	now := common.GetTimestamp()
	setting := operation_setting.GetAuthProtectionSetting().EmailLimits()
	recipient, domain := model.AccountEmailRecipient(request.Email)
	source := model.AuthCooldownAddress(request.ClientIP)
	if request.UserID > 0 {
		// Signed-in people behind one address do not share a count.
		source = fmt.Sprintf("user:%d", request.UserID)
	}
	row := model.AccountEmail{
		Purpose: request.Purpose, Recipient: recipient, Domain: domain, Source: source,
		Method: request.Method, Outcome: model.AccountEmailSent, CreatedAt: now,
	}

	emailGuardMutex.Lock()
	defer emailGuardMutex.Unlock()
	// The row is stored first: a request on another node then sees it.
	if err := model.CreateAccountEmail(&row); err != nil {
		return nil, err
	}
	refusal, risk, err := decideAccountEmail(&row, request, setting, now)
	if err != nil {
		_ = model.UpdateAccountEmailOutcome(row.Id, model.AccountEmailFailed, "")
		return nil, err
	}
	if refusal != nil {
		outcome := model.AccountEmailLimited
		if risk != "" {
			outcome = model.AccountEmailEscalated
		}
		return nil, errorsJoinRefusal(refusal, model.UpdateAccountEmailOutcome(row.Id, outcome, risk))
	}
	if risk != "" {
		if err := model.UpdateAccountEmailOutcome(row.Id, model.AccountEmailSent, risk); err != nil {
			return nil, err
		}
	}
	if err := checkSiteEmails(setting, now); err != nil {
		common.SysError(common.LogText("failed to check the emails of the site: %s", err.Error()))
	}
	return &EmailPermit{id: row.Id, email: request.Email}, nil
}

// errorsJoinRefusal prefers the database error: without the stored outcome
// the row would keep counting as an email that was sent.
func errorsJoinRefusal(refusal *EmailRefusal, err error) error {
	if err != nil {
		return err
	}
	return refusal
}

func decideAccountEmail(row *model.AccountEmail, request EmailRequest, setting operation_setting.EmailLimits, now int64) (*EmailRefusal, string, error) {
	refusal, err := recipientRefusal(row, setting, now)
	if refusal != nil || err != nil {
		return refusal, "", err
	}
	risk, err := emailRisk(row, setting, now)
	if err != nil || risk == "" || !setting.Enforced {
		return nil, risk, err
	}
	if row.Purpose == model.AccountEmailSignup && request.ThirdParty {
		return &EmailRefusal{Code: "email_third_party_required", Message: common.NewMessage("Email sign-up is paused for now. Continue with a third-party account.")}, risk, nil
	}
	return &EmailRefusal{Code: "email_source_limited", Message: common.NewMessage("Too many emails have been requested. Please try again later.")}, risk, nil
}

func recipientRefusal(row *model.AccountEmail, setting operation_setting.EmailLimits, now int64) (*EmailRefusal, error) {
	times, err := model.RecentAccountEmailTimes(row, now-86400, max(setting.RecipientHourly, setting.RecipientDaily, 1))
	if err != nil || len(times) == 0 {
		return nil, err
	}
	if wait := times[0] + int64(setting.RecipientInterval) - now; wait > 0 {
		return &EmailRefusal{Code: "email_recipient_wait", RetryAfter: wait,
			Message: common.NewMessage("An email was just sent to this address. Try again in {{seconds}} seconds.", map[string]any{"seconds": wait})}, nil
	}
	full := func(limit int, window int64) int64 {
		if limit < 1 || len(times) < limit {
			return 0
		}
		return times[limit-1] + window - now
	}
	if wait := max(full(setting.RecipientHourly, 3600), full(setting.RecipientDaily, 86400)); wait > 0 {
		return &EmailRefusal{Code: "email_recipient_limited", RetryAfter: wait,
			Message: common.NewMessage("Several emails have been sent to this address. Use the latest one, or try again later.")}, nil
	}
	return nil, nil
}

func emailRisk(row *model.AccountEmail, setting operation_setting.EmailLimits, now int64) (string, error) {
	if row.Source != "" {
		for _, window := range []struct {
			limit  int
			length int64
		}{{setting.SourceHourly, 3600}, {setting.SourceDaily, 86400}} {
			if window.limit < 1 {
				continue
			}
			if row.Method == HumanCheckFallback {
				window.limit = (window.limit + 1) / 2
			}
			count, err := model.CountAccountEmailsBySource(row, now-window.length)
			if err != nil {
				return "", err
			}
			if count >= int64(window.limit) {
				return EmailRiskSource, nil
			}
		}
	}
	// People who already have an account cannot switch to a third-party one.
	if row.Purpose != model.AccountEmailSignup {
		return "", nil
	}
	if setting.DomainHourly > 0 && !slices.Contains(commonEmailDomains, row.Domain) {
		count, err := model.CountSignupEmailsByDomain(row, now-3600)
		if err != nil {
			return "", err
		}
		if count >= int64(setting.DomainHourly) {
			return EmailRiskDomain, nil
		}
	}
	alert, err := model.ActiveEmailGuardAlert(now)
	if err != nil || alert == nil {
		return "", err
	}
	return EmailRiskStrict, nil
}

// checkSiteEmails raises an alert when codes stay unused or far more emails
// than usual are sent. The alert ends an hour after both stopped.
func checkSiteEmails(setting operation_setting.EmailLimits, now int64) error {
	grace := int64(emailCodeGrace / time.Second)
	sent, used, err := model.SignupCodeUse(now-3600-grace, now-grace)
	if err != nil {
		return err
	}
	reason := ""
	if setting.UnusedMinSent > 0 && sent >= int64(setting.UnusedMinSent) && used*100 < sent*int64(setting.UsedMinPercent) {
		reason = emailAlertCodesUnused
	} else if setting.VolumeMin > 0 {
		current, usual, err := model.AccountEmailVolume(now)
		if err != nil {
			return err
		}
		if current >= int64(setting.VolumeMin) && float64(current) >= usual*float64(setting.VolumeMultiple) {
			reason, sent, used = emailAlertVolume, current, 0
		}
	}
	if reason == "" {
		return nil
	}
	alert, opened, err := model.RaiseEmailGuardAlert(reason, sent, used, now, emailAlertLength)
	if err == nil && opened {
		notifyEmailGuardAlert(*alert, setting.Enforced)
	}
	return err
}

// notifyEmailGuardAlert tells the root user. It runs in the background,
// because the request that raised the alert must not wait for a mail server.
var notifyEmailGuardAlert = func(alert model.EmailGuardAlert, enforced bool) {
	common.SysLog(common.LogText("account email alert: reason=%s sent=%d used=%d", alert.Reason, alert.Sent, alert.Used))
	go func() {
		defer func() {
			if recover() != nil {
				common.SysError(common.LogText("account email alert could not be sent"))
			}
		}()
		notifyAdmins(dto.NotifyTypeEmailGuard, func(role int, _ dto.UserSetting) bool { return role == common.RoleRootUser },
			func(lang string) (string, string) { return emailGuardNotice(lang, alert, enforced) })
	}()
}

func emailGuardNotice(lang string, alert model.EmailGuardAlert, enforced bool) (subject, content string) {
	reason, action := i18n.MsgEmailGuardVolume, i18n.MsgEmailGuardObserved
	if alert.Reason == emailAlertCodesUnused {
		reason = i18n.MsgEmailGuardUnused
	}
	if enforced {
		action = i18n.MsgEmailGuardEnforced
	}
	return i18n.Translate(lang, i18n.MsgEmailGuardSubject, map[string]any{"SystemName": common.SystemName}),
		fmt.Sprintf("<p>%s</p><p>%s</p>",
			i18n.Translate(lang, reason, map[string]any{"Sent": alert.Sent, "Used": alert.Used}),
			i18n.Translate(lang, action))
}

// NotificationAddress is where an email notice goes. An address the user
// typed is used only after they confirmed it; until then the account address
// receives the notice.
func NotificationAddress(accountEmail string, setting dto.UserSetting) string {
	chosen := model.NormalizeEmail(setting.NotificationEmail)
	if chosen != "" && (chosen == setting.NotificationEmailVerified || chosen == model.NormalizeEmail(accountEmail)) {
		return strings.TrimSpace(setting.NotificationEmail)
	}
	return strings.TrimSpace(accountEmail)
}

// EmailOverview is what the administrator sees about account emails.
type EmailOverview struct {
	Now    int64                     `json:"now"`
	Totals []model.AccountEmailTotal `json:"totals"`
	// Sign-up codes old enough to have been entered.
	SignupSent int64                   `json:"signup_sent"`
	SignupUsed int64                   `json:"signup_used"`
	Active     *model.EmailGuardAlert  `json:"active"`
	Alerts     []model.EmailGuardAlert `json:"alerts"`
	Enforced   bool                    `json:"enforced"`
	ThirdParty bool                    `json:"third_party"`
}

// AccountEmailOverview covers the last 24 hours and the latest alerts.
func AccountEmailOverview() (*EmailOverview, error) {
	now := common.GetTimestamp()
	overview := &EmailOverview{Now: now, Enforced: operation_setting.GetAuthProtectionSetting().EmailEscalationEnabled}
	var err error
	if overview.Totals, err = model.AccountEmailTotals(now - 86400); err != nil {
		return nil, err
	}
	if overview.SignupSent, overview.SignupUsed, err = model.SignupCodeUse(now-86400, now-int64(emailCodeGrace/time.Second)); err != nil {
		return nil, err
	}
	if overview.Active, err = model.ActiveEmailGuardAlert(now); err != nil {
		return nil, err
	}
	overview.Alerts, err = model.ListEmailGuardAlerts(5)
	return overview, err
}
