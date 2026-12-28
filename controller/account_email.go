package controller

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"strconv"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/oauth"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
	"golang.org/x/sync/semaphore"
)

// Limit anonymous email work independently of the per-IP request limits.
const maxAccountEmails = 32

var accountEmailSlots = semaphore.NewWeighted(maxAccountEmails)

// WaitForAccountEmails drains accepted work after HTTP shutdown, before the DB closes.
func WaitForAccountEmails(ctx context.Context) error {
	if err := accountEmailSlots.Acquire(ctx, maxAccountEmails); err != nil {
		return err
	}
	accountEmailSlots.Release(maxAccountEmails)
	return nil
}

// passHumanCheck asks the visitor to show they are a person: with Turnstile
// where it is on, otherwise with the arithmetic question. The question also
// replaces a Turnstile that did not load. It returns the check that was
// passed, and writes the response when it returns false.
func passHumanCheck(c *gin.Context, action string, answer signupVerificationInput) (string, bool) {
	questionEnabled := operation_setting.GetAuthProtectionSetting().RegisterChallengeEnabled
	turnstileEnabled := middleware.TurnstileEnabled()
	if turnstileEnabled && (middleware.HasTurnstileToken(c) || !questionEnabled) {
		return service.HumanCheckTurnstile, middleware.PassTurnstile(c, action)
	}
	if !questionEnabled {
		return service.HumanCheckNone, true
	}
	if refuseDuringAuthCooldown(c, model.AuthCooldownRegister) || !passSignupVerification(c, answer) {
		return "", false
	}
	if turnstileEnabled {
		return service.HumanCheckFallback, true
	}
	return service.HumanCheckQuestion, true
}

// thirdPartySignupAvailable reports whether the sign-up page offers another
// account to continue with.
func thirdPartySignupAvailable() bool {
	common.OptionMapRWMutex.RLock()
	builtIn := common.GitHubOAuthEnabled || common.LinuxDOOAuthEnabled || common.WeChatAuthEnabled || common.TelegramOAuthEnabled
	common.OptionMapRWMutex.RUnlock()
	return builtIn || system_setting.GetDiscordSettings().Enabled || system_setting.GetOIDCSettings().Enabled ||
		len(oauth.GetEnabledCustomProviders()) > 0
}

// accountEmailKey holds the request a check accepted.
const accountEmailKey = "account_email"

type anonymousEmailInput struct {
	Email string `json:"email"`
	signupVerificationInput
}

// CheckSignupEmailRequest stops a request for a registration code unless the
// visitor passed the human check. It runs before the email rate limit, so
// that a wrong answer does not use up an email.
func CheckSignupEmailRequest(c *gin.Context) {
	requireEmail, err := passwordRegistrationPolicy()
	if err != nil {
		common.ApiError(c, err)
		c.Abort()
		return
	}
	if !requireEmail {
		common.ApiErrorT(c, "Email verification for registration is disabled")
		c.Abort()
		return
	}
	if refuseDuringAuthCooldown(c, model.AuthCooldownRegister) {
		c.Abort()
		return
	}
	acceptAnonymousEmail(c, model.AccountEmailSignup, middleware.TurnstileSignupEmail, service.ValidateAccountEmail)
}

// CheckPasswordResetRequest is the same check for a password reset.
func CheckPasswordResetRequest(c *gin.Context) {
	if !requirePasswordLogin(c) {
		c.Abort()
		return
	}
	acceptAnonymousEmail(c, model.AccountEmailPasswordReset, middleware.TurnstilePasswordReset, func(email string) (string, error) {
		// Accounts that predate the current email rules can still be reset.
		email = model.NormalizeEmail(email)
		if common.Validate.Var(email, "required,email") != nil {
			return "", service.ErrAccountEmailInvalid
		}
		return email, nil
	})
}

func acceptAnonymousEmail(c *gin.Context, purpose, action string, validate func(string) (string, error)) {
	var input anonymousEmailInput
	if err := common.DecodeJson(c.Request.Body, &input); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		c.Abort()
		return
	}
	email, err := validate(input.Email)
	if err != nil {
		writeSecurityOperationError(c, err)
		c.Abort()
		return
	}
	// The proof is used up here, so every email needs a new one.
	method, ok := passHumanCheck(c, action, input.signupVerificationInput)
	if !ok {
		c.Abort()
		return
	}
	c.Set(accountEmailKey, service.EmailRequest{
		Purpose: purpose, Email: email, Method: method, ClientIP: c.ClientIP(), ThirdParty: thirdPartySignupAvailable(),
	})
}

// SendAnonymousEmail mails the address a check accepted, and no other. Keep
// both the account lookup and provider latency out of the HTTP response:
// neither the reply nor its delay may tell whether an account exists.
func SendAnonymousEmail(c *gin.Context) {
	value, _ := c.Get(accountEmailKey)
	request, ok := value.(service.EmailRequest)
	if !ok {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	deliver := deliverRegistrationEmail
	if request.Purpose == model.AccountEmailPasswordReset {
		deliver = deliverPasswordResetEmail
	}
	// Never pass a pooled Gin context or the original request to the worker.
	lang, requestID := i18n.StatedLang(c), c.GetString(common.RequestIdKey)
	if !accountEmailSlots.TryAcquire(1) {
		common.ApiErrorStatus(c, http.StatusServiceUnavailable, common.NewMessage("Please try again later."))
		return
	}
	permit, err := service.ReserveAccountEmail(request)
	if err != nil {
		accountEmailSlots.Release(1)
		if !writeEmailRefusal(c, err) {
			common.SysError(common.LogText("failed to record an account email: %s", err.Error()))
			common.ApiErrorT(c, "Database error, please contact the administrator")
		}
		return
	}
	go func() {
		defer accountEmailSlots.Release(1)
		defer func() {
			if recover() != nil {
				common.SysError(common.LogText("Account email worker panicked (request %s)", requestID))
			}
		}()
		deliver(permit, lang, requestID)
	}()
	c.JSON(http.StatusOK, gin.H{"success": true, "message": ""})
}

// writeEmailRefusal answers a request that a limit refused and reports
// whether err was one.
func writeEmailRefusal(c *gin.Context, err error) bool {
	var refusal *service.EmailRefusal
	if !errors.As(err, &refusal) {
		return false
	}
	fields := gin.H{"code": refusal.Code}
	if refusal.RetryAfter > 0 {
		c.Header("Retry-After", strconv.FormatInt(refusal.RetryAfter, 10))
		fields["retry_after"] = refusal.RetryAfter
	}
	common.ApiErrorStatus(c, http.StatusOK, refusal.Message, fields)
	return true
}

type notificationEmailInput struct {
	anonymousEmailInput
	FlowToken string `json:"flow_token"`
	Code      string `json:"code"`
}

// StartNotificationEmail mails a code to the address that a user wants to
// receive notices at.
func StartNotificationEmail(c *gin.Context) {
	var input notificationEmailInput
	if err := common.DecodeJson(c.Request.Body, &input); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	email, err := service.ValidateAccountEmail(input.Email)
	if err != nil {
		writeSecurityOperationError(c, err)
		return
	}
	method, ok := passHumanCheck(c, middleware.TurnstileNotificationEmail, input.signupVerificationInput)
	if !ok {
		return
	}
	userId := c.GetInt("id")
	permit, err := service.ReserveAccountEmail(service.EmailRequest{
		Purpose: model.AccountEmailNotification, Email: email, Method: method, UserID: userId,
	})
	if err != nil {
		writeSecurityOperationError(c, err)
		return
	}
	token, err := sendNotificationEmailCode(permit, userId, service.AccountMailLanguage(c, userId))
	if err != nil {
		permit.Failed()
		common.SysError(common.LogText("Notification address email delivery failed (user %d, error %T)", userId, err))
		common.ApiErrorT(c, "Verification email could not be sent. Please try again later.")
		return
	}
	common.ApiSuccess(c, gin.H{"flow_token": token, "email": email})
}

func sendNotificationEmailCode(permit *service.EmailPermit, userId int, lang string) (string, error) {
	code, hash, err := service.GenerateEmailCode()
	if err != nil {
		return "", err
	}
	token, err := model.CreateNotificationEmail(userId, permit.Email(), hash)
	if err != nil {
		return "", err
	}
	name := map[string]any{"SystemName": common.SystemName}
	content := fmt.Sprintf("<p>%s</p>%s<p>%s</p>",
		i18n.Translate(lang, i18n.MsgEmailNotificationIntro, name),
		common.EmailCode(code),
		i18n.Translate(lang, i18n.MsgEmailVerificationValidity, map[string]any{"Minutes": int(model.NotificationEmailTTL.Minutes())}))
	return token, common.SendEmail(i18n.Translate(lang, i18n.MsgEmailNotificationSubject, name), permit.Email(), content)
}

// ConfirmNotificationEmail marks an address as confirmed by the user. Saving
// it as the notification address is a separate step.
func ConfirmNotificationEmail(c *gin.Context) {
	var input notificationEmailInput
	if err := common.DecodeJson(c.Request.Body, &input); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	email, err := model.ConfirmNotificationEmail(c.GetInt("id"), input.FlowToken, input.Code)
	switch {
	case errors.Is(err, model.ErrNotificationEmailCode):
		common.ApiErrorStatus(c, http.StatusOK, common.NewMessage("Verification code is incorrect or has expired"), gin.H{"code": "email_code_invalid"})
	case errors.Is(err, model.ErrNotificationEmailLocked):
		common.ApiErrorStatus(c, http.StatusOK, common.NewMessage("Too many wrong codes. Request a new one."), gin.H{"code": "email_code_locked"})
	case err != nil:
		common.ApiError(c, err)
	default:
		common.ApiSuccess(c, gin.H{"email": email})
	}
}

// GetAccountEmailOverview summarises the account emails of the last 24 hours.
func GetAccountEmailOverview(c *gin.Context) {
	overview, err := service.AccountEmailOverview()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	overview.ThirdParty = thirdPartySignupAvailable()
	common.ApiSuccess(c, overview)
}
