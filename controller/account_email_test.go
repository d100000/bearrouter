package controller

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

// setupAccountEmailTest opens the anonymous email requests with the default
// limits, without a human check, and returns the addresses that got mail.
func setupAccountEmailTest(t *testing.T) (*model.User, *operation_setting.AuthProtectionSetting, *[]string) {
	t.Helper()
	user := setupAuthProtectionTest(t)
	common.EmailVerificationEnabled = true
	previousLogin, previousGitHub := common.PasswordLoginEnabled, common.GitHubOAuthEnabled
	common.PasswordLoginEnabled, common.GitHubOAuthEnabled = true, false
	t.Cleanup(func() { common.PasswordLoginEnabled, common.GitHubOAuthEnabled = previousLogin, previousGitHub })
	setting := operation_setting.GetAuthProtectionSetting()
	setting.RegisterChallengeEnabled = false
	configureEmailDelivery(t, map[string]string{"EmailProvider": "resend", "ResendApiKey": "test-key", "ResendFrom": "sender@example.org"})
	delivered := &[]string{}
	http.DefaultTransport = emailHTTPTransport(func(req *http.Request) (*http.Response, error) {
		var mail struct{ To []string }
		if err := common.DecodeJson(req.Body, &mail); err != nil {
			return nil, err
		}
		*delivered = append(*delivered, mail.To...)
		return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(`{"id":"test-email"}`))}, nil
	})
	return user, setting, delivered
}

func requestAccountEmail(t *testing.T, path, email, ip string) authProtectionResult {
	t.Helper()
	handler := requestSignupEmail
	if path == "/api/reset_password" {
		handler = func(c *gin.Context) { requestPasswordReset(c, email) }
	}
	result := authProtectionRequest(t, "POST", path, `{"email":"`+email+`"}`, ip, handler)
	require.NoError(t, WaitForAccountEmails(t.Context()))
	return result
}

// recordEmails stores count emails that were sent age ago.
func recordEmails(t *testing.T, count int, age time.Duration, change func(index int, row *model.AccountEmail)) {
	t.Helper()
	for index := range count {
		row := model.AccountEmail{Purpose: model.AccountEmailSignup, Outcome: model.AccountEmailSent, CreatedAt: time.Now().Add(-age).Unix()}
		row.Recipient, row.Domain = model.AccountEmailRecipient(fmt.Sprintf("reader%d@gmail.com", index))
		row.Source = fmt.Sprintf("198.51.100.%d", index)
		if change != nil {
			change(index, &row)
		}
		require.NoError(t, model.CreateAccountEmail(&row))
	}
}

func TestAccountEmailRecipientLimits(t *testing.T) {
	user, _, delivered := setupAccountEmailTest(t)
	const owner = "owner@example.org"
	require.NoError(t, model.DB.Model(user).Update("email", owner).Error)
	t.Cleanup(func() {
		for _, email := range []string{owner, "stranger@example.org"} {
			common.DeleteKey(email, common.EmailVerificationPurpose)
			common.DeleteKey(email, common.PasswordResetPurpose)
		}
	})
	for _, tc := range []struct{ path, mailed, silent string }{
		{"/api/verification", "stranger@example.org", owner},
		{"/api/reset_password", owner, "stranger@example.org"},
	} {
		t.Run(tc.path, func(t *testing.T) {
			*delivered = nil
			require.NoError(t, model.DB.Where("1 = 1").Delete(&model.AccountEmail{}).Error)
			// Whether an account exists shows neither in the first answer nor in
			// the refusals that follow.
			for range 2 {
				first, second := requestAccountEmail(t, tc.path, tc.mailed, "203.0.113.1"), requestAccountEmail(t, tc.path, tc.silent, "203.0.113.2")
				assert.Equal(t, first.Success, second.Success)
				assert.Equal(t, first.Code, second.Code)
			}
			assert.Equal(t, []string{tc.mailed}, *delivered)
			// Another network or spelling is still the same mailbox.
			local, domain, _ := strings.Cut(tc.mailed, "@")
			assert.Equal(t, "email_recipient_wait", requestAccountEmail(t, tc.path, strings.ToUpper(local)+"+x@"+domain, "203.0.113.3").Code)

			for _, limit := range []struct {
				count int
				age   time.Duration
			}{{3, 50 * time.Minute}, {5, 23 * time.Hour}} {
				age := func(count int) {
					require.NoError(t, model.DB.Where("1 = 1").Delete(&model.AccountEmail{}).Error)
					recordEmails(t, count, limit.age, func(_ int, row *model.AccountEmail) {
						row.Recipient, row.Domain = model.AccountEmailRecipient(tc.mailed)
						if tc.path == "/api/reset_password" {
							row.Purpose = model.AccountEmailPasswordReset
						}
					})
				}
				age(limit.count - 1)
				assert.True(t, requestAccountEmail(t, tc.path, tc.mailed, "203.0.113.1").Success)
				age(limit.count)
				assert.Equal(t, "email_recipient_limited", requestAccountEmail(t, tc.path, tc.mailed, "203.0.113.1").Code)
			}
		})
	}
	// Sign-up requests for an address do not keep its owner from a reset.
	require.NoError(t, model.DB.Where("purpose = ?", model.AccountEmailPasswordReset).Delete(&model.AccountEmail{}).Error)
	assert.True(t, requestAccountEmail(t, "/api/reset_password", owner, "203.0.113.4").Success)
}

// Signs of abuse are only recorded until the administrator turns blocking on.
func TestAccountEmailAbuseIsRecordedThenRefused(t *testing.T) {
	_, setting, delivered := setupAccountEmailTest(t)
	const ip = "203.0.113.9"
	_, domain := model.AccountEmailRecipient("x@rare.example")
	t.Cleanup(func() { common.DeleteKey("next@rare.example", common.EmailVerificationPurpose) })
	for _, tc := range []struct {
		name, risk string
		prepare    func()
	}{
		{"one network", service.EmailRiskSource, func() {
			recordEmails(t, 10, 30*time.Minute, func(_ int, row *model.AccountEmail) { row.Source = ip })
		}},
		{"one uncommon domain", service.EmailRiskDomain, func() {
			recordEmails(t, 20, 30*time.Minute, func(_ int, row *model.AccountEmail) { row.Domain = domain })
		}},
		{"site-wide alert", service.EmailRiskStrict, func() {
			_, opened, err := model.RaiseEmailGuardAlert("volume", 100, 0, common.GetTimestamp(), time.Hour)
			require.NoError(t, err)
			require.True(t, opened)
		}},
	} {
		t.Run(tc.name, func(t *testing.T) {
			require.NoError(t, model.DB.Where("1 = 1").Delete(&model.EmailGuardAlert{}).Error)
			for _, step := range []struct {
				enforced, thirdParty bool
				code, outcome        string
			}{
				{false, true, "", model.AccountEmailSent},
				{true, true, "email_third_party_required", model.AccountEmailEscalated},
				{true, false, "email_source_limited", model.AccountEmailEscalated},
			} {
				require.NoError(t, model.DB.Where("1 = 1").Delete(&model.AccountEmail{}).Error)
				if tc.risk != service.EmailRiskStrict || !step.enforced {
					tc.prepare()
				}
				*delivered = nil
				setting.EmailEscalationEnabled, common.GitHubOAuthEnabled = step.enforced, step.thirdParty
				result := requestAccountEmail(t, "/api/verification", "next@rare.example", ip)
				assert.Equal(t, step.code, result.Code)
				assert.Equal(t, step.code == "", len(*delivered) == 1)
				var row model.AccountEmail
				require.NoError(t, model.DB.Order("id DESC").First(&row).Error)
				assert.Equal(t, step.outcome, row.Outcome)
				assert.Equal(t, tc.risk, row.Risk)
			}
		})
	}
	// A person who has an account cannot switch to a third-party one.
	assert.True(t, requestAccountEmail(t, "/api/reset_password", "someone@rare.example", "203.0.113.10").Success)
}

func TestUnusedSignupCodesRaiseOneAlert(t *testing.T) {
	_, _, _ = setupAccountEmailTest(t)
	const email = "reader0@gmail.com"
	t.Cleanup(func() { common.DeleteKey("next@gmail.com", common.EmailVerificationPurpose) })
	alerts := func() []model.EmailGuardAlert {
		rows, err := model.ListEmailGuardAlerts(10)
		require.NoError(t, err)
		return rows
	}
	// Codes sent a moment ago may still be entered and do not count.
	recordEmails(t, 40, time.Minute, nil)
	require.True(t, requestAccountEmail(t, "/api/verification", "next@gmail.com", "203.0.113.20").Success)
	assert.Empty(t, alerts())

	require.NoError(t, model.DB.Model(&model.AccountEmail{}).Where("1 = 1").Update("created_at", time.Now().Add(-20*time.Minute).Unix()).Error)
	require.NoError(t, model.DB.Model(&model.AccountEmail{}).Where("id <= ?", 20).Update("code_used", true).Error)
	require.True(t, requestAccountEmail(t, "/api/verification", "next@gmail.com", "203.0.113.20").Success)
	assert.Empty(t, alerts(), "half of the codes were entered")

	require.NoError(t, model.DB.Model(&model.AccountEmail{}).Where("1 = 1").Updates(map[string]any{
		"code_used": false, "created_at": time.Now().Add(-20 * time.Minute).Unix(),
	}).Error)
	require.NoError(t, model.MarkSignupEmailUsed(email))
	require.True(t, requestAccountEmail(t, "/api/verification", "next@gmail.com", "203.0.113.20").Success)
	require.True(t, requestAccountEmail(t, "/api/verification", "another@gmail.com", "203.0.113.21").Success)
	raised := alerts()
	require.Len(t, raised, 1)
	assert.Equal(t, "codes_unused", raised[0].Reason)
	assert.EqualValues(t, 1, raised[0].Used)
	overview, err := service.AccountEmailOverview()
	require.NoError(t, err)
	require.NotNil(t, overview.Active)
	assert.EqualValues(t, 1, overview.SignupUsed)
	assert.NotEmpty(t, overview.Totals)
}

// The question stands in for a Turnstile that did not load, and a network
// that uses it gets half the emails.
func TestHumanCheckFallsBackToTheQuestion(t *testing.T) {
	_, setting, _ := setupAccountEmailTest(t)
	previousTurnstile, previousSecret := common.TurnstileCheckEnabled, common.TurnstileSecretKey
	t.Cleanup(func() { common.TurnstileCheckEnabled, common.TurnstileSecretKey = previousTurnstile, previousSecret })
	common.TurnstileSecretKey = "test-secret"
	http.DefaultTransport = emailHTTPTransport(func(*http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(`{"success":true,"action":"signup"}`))}, nil
	})
	for index, tc := range []struct {
		name                          string
		turnstile, question, hasToken bool
		answered, wantOK              bool
		want, wantCode                string
	}{
		{name: "nothing is configured", wantOK: true, want: service.HumanCheckNone},
		{name: "question only", question: true, answered: true, wantOK: true, want: service.HumanCheckQuestion},
		{name: "question unanswered", question: true, wantCode: "signup_verification_failed"},
		{name: "Turnstile alone", turnstile: true, question: true, hasToken: true, wantOK: true, want: service.HumanCheckTurnstile},
		{name: "Turnstile did not load", turnstile: true, question: true, answered: true, wantOK: true, want: service.HumanCheckFallback},
		{name: "neither", turnstile: true, question: true, wantCode: "signup_verification_failed"},
		{name: "no question to fall back to", turnstile: true, answered: true, wantCode: "turnstile_required"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			ip := fmt.Sprintf("203.0.113.%d", 40+index)
			setting.RegisterChallengeEnabled = true
			var input signupVerificationInput
			if tc.answered {
				token, answer := agedSignupChallenge(t, ip)
				input = signupVerificationInput{ChallengeToken: token, ChallengeAnswer: answer, Behavior: humanSignupBehavior(answer)}
			}
			setting.RegisterChallengeEnabled, common.TurnstileCheckEnabled = tc.question, tc.turnstile
			rec := httptest.NewRecorder()
			c, _ := gin.CreateTestContext(rec)
			c.Request = httptest.NewRequest(http.MethodPost, "/api/user/register", nil)
			c.Request.RemoteAddr = ip + ":40000"
			if tc.hasToken {
				c.Request.Header.Set(middleware.TurnstileHeader, "token")
			}
			method, ok := passHumanCheck(c, middleware.TurnstileSignup, input)
			assert.Equal(t, tc.wantOK, ok)
			if tc.wantOK {
				assert.Equal(t, tc.want, method)
			} else {
				assert.Contains(t, rec.Body.String(), tc.wantCode)
			}
		})
	}

	recordEmails(t, 5, 30*time.Minute, func(_ int, row *model.AccountEmail) { row.Source = "203.0.113.80" })
	setting.EmailEscalationEnabled = true
	request := service.EmailRequest{Purpose: model.AccountEmailSignup, Email: "a@gmail.com", ClientIP: "203.0.113.80", Method: service.HumanCheckTurnstile}
	_, err := service.ReserveAccountEmail(request)
	require.NoError(t, err)
	request.Email, request.Method = "b@gmail.com", service.HumanCheckFallback
	_, err = service.ReserveAccountEmail(request)
	var refusal *service.EmailRefusal
	require.ErrorAs(t, err, &refusal)
	assert.Equal(t, "email_source_limited", refusal.Code)
}

func TestNotificationEmailMustBeConfirmed(t *testing.T) {
	_, identity := setupSecurityEnrollmentTest(t)
	disableAuthProtectionForTest(t)
	mailbox := newSecurityMailbox(t)
	const legacy, account, chosen = "legacy@example.com", "account@example.com", "alerts@example.com"
	require.NoError(t, model.DB.Model(&model.User{}).Where("id = ?", identity.UserID).Update("email", account).Error)
	require.NoError(t, model.UpdateUserSetting(identity.UserID, dto.UserSetting{NotifyType: dto.NotifyTypeEmail, NotificationEmail: legacy, Language: "en"}))
	post := func(path, body string, handler gin.HandlerFunc) (result securityEnrollmentResponse) {
		t.Helper()
		require.NoError(t, common.Unmarshal(securityEnrollmentRequest("POST", path, body, "", identity, handler).Body.Bytes(), &result))
		return result
	}
	save := func(email string) securityEnrollmentResponse {
		return post("/api/user/setting", `{"notify_type":"email","notification_email":"`+email+`"}`, UpdateUserSetting)
	}
	address := func() string {
		user, err := model.GetUserById(identity.UserID, true)
		require.NoError(t, err)
		return service.NotificationAddress(user.Email, user.GetSetting())
	}
	start := func(email string) string {
		t.Helper()
		result := post("/api/user/notification-email/start", `{"email":"`+email+`"}`, StartNotificationEmail)
		require.True(t, result.Success)
		var data struct {
			FlowToken string `json:"flow_token"`
		}
		require.NoError(t, common.Unmarshal(result.Data, &data))
		return data.FlowToken
	}
	confirm := func(token, code string) securityEnrollmentResponse {
		return post("/api/user/notification-email/confirm", `{"flow_token":"`+token+`","code":"`+code+`"}`, ConfirmNotificationEmail)
	}

	// An address saved before this rule stays, but receives nothing.
	assert.Equal(t, account, address())
	assert.True(t, save(legacy).Success)
	assert.False(t, save(chosen).Success)
	assert.True(t, save(account).Success)

	token := start(chosen)
	for attempt := 1; attempt <= 5; attempt++ {
		assert.False(t, confirm(token, "wrong").Success)
	}
	assert.False(t, confirm(token, mailbox.code(t, chosen)).Success, "the code is void after five wrong tries")

	token = start(chosen)
	code := mailbox.code(t, chosen)
	_, err := model.ConfirmNotificationEmail(identity.UserID+1, token, code)
	assert.ErrorIs(t, err, model.ErrNotificationEmailCode, "a code belongs to one user")
	require.True(t, confirm(token, code).Success)
	assert.False(t, confirm(token, code).Success, "a code works once")
	assert.Equal(t, account, address())
	require.True(t, save("Alerts@example.com").Success)
	assert.Equal(t, "Alerts@example.com", address())
	// Another notification method keeps the confirmation for later.
	require.True(t, post("/api/user/setting", `{"notify_type":"webhook","webhook_url":"https://example.com/hook"}`, UpdateUserSetting).Success)
	assert.True(t, save(chosen).Success)
}
