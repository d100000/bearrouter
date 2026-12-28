package controller

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/middleware"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/gorm"
)

type authProtectionResult struct {
	Success         bool   `json:"success"`
	Message         string `json:"message"`
	Code            string `json:"code"`
	CooldownSeconds int64  `json:"cooldown_seconds"`
	Data            struct {
		Enabled  bool   `json:"enabled"`
		Token    string `json:"token"`
		Question string `json:"question"`
	} `json:"data"`
}

func setupAuthProtectionTest(t *testing.T) *model.User {
	t.Helper()
	user, _ := setupSecurityEnrollmentTest(t)
	require.NoError(t, model.DB.AutoMigrate(&model.Token{}))
	setting := operation_setting.GetAuthProtectionSetting()
	previous := *setting
	previousRegister, previousPassword, previousEmail := common.RegisterEnabled, common.PasswordRegisterEnabled, common.EmailVerificationEnabled
	previousToken := constant.GenerateDefaultToken
	common.RegisterEnabled, common.PasswordRegisterEnabled, common.EmailVerificationEnabled = true, true, false
	constant.GenerateDefaultToken = false
	t.Cleanup(func() {
		*setting = previous
		common.RegisterEnabled, common.PasswordRegisterEnabled, common.EmailVerificationEnabled = previousRegister, previousPassword, previousEmail
		constant.GenerateDefaultToken = previousToken
	})
	return user
}

// disableAuthProtectionForTest switches the address cooldown, the human check
// and the limits of a mailbox off for a test of another part of sign-in or sign-up.
func disableAuthProtectionForTest(t *testing.T) {
	t.Helper()
	setting := operation_setting.GetAuthProtectionSetting()
	previous := *setting
	setting.CooldownEnabled, setting.RegisterChallengeEnabled = false, false
	setting.EmailRecipientInterval, setting.EmailRecipientHourly, setting.EmailRecipientDaily = 0, 0, 0
	t.Cleanup(func() { *setting = previous })
}

func authProtectionRequest(t *testing.T, method, path, body, ip string, handler gin.HandlerFunc, params ...gin.Param) authProtectionResult {
	t.Helper()
	response := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(response)
	c.Request = httptest.NewRequest(method, path, strings.NewReader(body))
	c.Request.Header.Set("Content-Type", "application/json")
	c.Request.RemoteAddr = ip + ":40000"
	if strings.Contains(ip, ":") {
		c.Request.RemoteAddr = "[" + ip + "]:40000"
	}
	c.Params = params
	c.Set("id", 1)
	c.Set("role", common.RoleRootUser)
	handler(c)
	var result authProtectionResult
	require.NoError(t, common.Unmarshal(response.Body.Bytes(), &result), response.Body.String())
	return result
}

func loginAttempt(t *testing.T, username, password, ip string) authProtectionResult {
	t.Helper()
	body, err := common.Marshal(LoginRequest{Username: username, Password: password})
	require.NoError(t, err)
	return authProtectionRequest(t, "POST", "/api/user/login", string(body), ip, Login)
}

func TestLoginCooldownByClientAddress(t *testing.T) {
	user := setupAuthProtectionTest(t)
	const ip, password = "203.0.113.7", "enrollment-password"
	failRound := func(t *testing.T, ip string) authProtectionResult {
		t.Helper()
		var last authProtectionResult
		for attempt := 1; attempt <= 10; attempt++ {
			// A name that does not exist counts like a wrong password.
			username := user.Username
			if attempt%2 == 0 {
				username = "nobody"
			}
			last = loginAttempt(t, username, "wrong-password", ip)
			require.False(t, last.Success)
			if attempt < 10 {
				require.Empty(t, last.Code, "attempt %d", attempt)
				require.Equal(t, "Username or password is incorrect, or user has been banned", last.Message)
			}
		}
		return last
	}
	expire := func(t *testing.T) {
		t.Helper()
		require.NoError(t, model.DB.Model(&model.AuthCooldown{}).Where("address = ?", ip).
			Update("cooldown_until", common.GetTimestamp()-1).Error)
	}

	first := failRound(t, ip)
	assert.Equal(t, "auth_cooldown", first.Code)
	assert.EqualValues(t, 15*60, first.CooldownSeconds)

	// The right password is refused during the cooldown, and the answer does
	// not depend on the account that was named.
	refused := loginAttempt(t, user.Username, password, ip)
	assert.False(t, refused.Success)
	assert.Equal(t, "auth_cooldown", refused.Code)
	assert.InDelta(t, 15*60, refused.CooldownSeconds, 2)
	assert.Equal(t, refused.Code, loginAttempt(t, "nobody", "wrong-password", ip).Code)
	// The 2FA step of the same client is refused as well.
	assert.Equal(t, "auth_cooldown", authProtectionRequest(t, "POST", "/api/user/login/verify", `{"flow_token":"x","code":"123456"}`, ip, VerifyLogin).Code)
	// So are its passkey steps.
	assert.Equal(t, "auth_cooldown", authProtectionRequest(t, "POST", "/api/user/login/passkey/begin", `{"flow_token":"x"}`, ip, LoginPasskeyBegin).Code)
	assert.Equal(t, "auth_cooldown", authProtectionRequest(t, "POST", "/api/user/login/passkey/finish", `{"flow_token":"x","passkey_flow_token":"y","credential":{}}`, ip, LoginPasskeyFinish).Code)
	// Another client can still sign in to the same account.
	assert.True(t, loginAttempt(t, user.Username, password, "203.0.113.8").Success)
	// Requests during the cooldown do not extend it or add records.
	var records []model.AuthCooldownRecord
	require.NoError(t, model.DB.Order("id").Find(&records).Error)
	require.Len(t, records, 1)
	assert.Equal(t, 1, records[0].Strike)
	assert.Equal(t, 10, records[0].Failures)
	assert.EqualValues(t, 15*60, records[0].EndsAt-records[0].StartedAt)

	// When the cooldown is over the client signs in again. A success does not
	// clear the strike, so the next round is the long one.
	expire(t)
	assert.True(t, loginAttempt(t, user.Username, password, ip).Success)
	second := failRound(t, ip)
	assert.Equal(t, "auth_cooldown", second.Code)
	assert.EqualValues(t, 3*60*60, second.CooldownSeconds)

	// The admin list shows the running cooldown, and the history both rounds.
	active, total, err := model.ListActiveAuthCooldowns(model.AuthCooldownQuery{Flow: model.AuthCooldownLogin, Address: "203.0.113.", Limit: 10})
	require.NoError(t, err)
	require.EqualValues(t, 1, total)
	require.Len(t, active, 1)
	assert.Equal(t, 2, active[0].Strikes)
	_, total, err = model.ListActiveAuthCooldowns(model.AuthCooldownQuery{Flow: model.AuthCooldownRegister, Limit: 10})
	require.NoError(t, err)
	assert.Zero(t, total)
	_, total, err = model.ListAuthCooldownRecords(model.AuthCooldownQuery{Address: "203.0.113.7", Limit: 10})
	require.NoError(t, err)
	assert.EqualValues(t, 2, total)
	// "_" and "%" in the filter are literal.
	_, total, err = model.ListAuthCooldownRecords(model.AuthCooldownQuery{Address: "203_", Limit: 10})
	require.NoError(t, err)
	assert.Zero(t, total)

	// An admin releases it: the client signs in at once and starts again at
	// the short cooldown.
	released := authProtectionRequest(t, "POST", "/api/auth-cooldown/1/release", "", "198.51.100.1", ReleaseAuthCooldown, gin.Param{Key: "id", Value: strconv.Itoa(active[0].Id)})
	require.True(t, released.Success, released.Message)
	require.NoError(t, model.DB.Order("id").Find(&records).Error)
	require.Len(t, records, 2)
	assert.Zero(t, records[0].ReleasedAt)
	assert.NotZero(t, records[1].ReleasedAt)
	assert.Equal(t, 1, records[1].ReleasedBy)
	assert.True(t, loginAttempt(t, user.Username, password, ip).Success)
	assert.EqualValues(t, 15*60, failRound(t, ip).CooldownSeconds)
	assert.False(t, authProtectionRequest(t, "POST", "/api/auth-cooldown/999/release", "", "198.51.100.1", ReleaseAuthCooldown, gin.Param{Key: "id", Value: "999"}).Success)
}

func TestLoginCooldownRoundsAndSwitch(t *testing.T) {
	user := setupAuthProtectionTest(t)
	const ip = "203.0.113.20"
	fail := func(count int, ip string) (last authProtectionResult) {
		for range count {
			last = loginAttempt(t, user.Username, "wrong-password", ip)
		}
		return last
	}

	// Failures more than an hour apart are separate rounds.
	assert.Empty(t, fail(9, ip).Code)
	require.NoError(t, model.DB.Model(&model.AuthCooldown{}).Where("address = ?", ip).
		Update("last_failure_at", common.GetTimestamp()-3601).Error)
	assert.Empty(t, fail(9, ip).Code)
	assert.Equal(t, "auth_cooldown", fail(1, ip).Code)

	// A day without failures after a cooldown brings back the short one.
	past := common.GetTimestamp() - 25*60*60
	require.NoError(t, model.DB.Model(&model.AuthCooldown{}).Where("address = ?", ip).
		Updates(map[string]any{"cooldown_until": past, "last_failure_at": past}).Error)
	assert.EqualValues(t, 15*60, fail(10, ip).CooldownSeconds)

	// Every address of one IPv6 /64 is the same client; IPv4 addresses are not.
	assert.Empty(t, fail(5, "2001:db8:1:2::1").Code)
	assert.Empty(t, fail(4, "2001:db8:1:2:ffff::9").Code)
	assert.Equal(t, "auth_cooldown", fail(1, "2001:db8:1:2::3").Code)
	assert.Equal(t, "auth_cooldown", loginAttempt(t, user.Username, "enrollment-password", "2001:db8:1:2::4").Code)
	assert.True(t, loginAttempt(t, user.Username, "enrollment-password", "2001:db8:1:3::4").Success)
	assert.Equal(t, "2001:db8:1:2::/64", model.AuthCooldownAddress("2001:db8:1:2::4"))
	assert.Equal(t, "203.0.113.20", model.AuthCooldownAddress("::ffff:203.0.113.20"))
	// A request from the machine itself is listed as ::1, not as ::/64.
	assert.Equal(t, "::1", model.AuthCooldownAddress("::1"))
	assert.Equal(t, "fe80::/64", model.AuthCooldownAddress("fe80::1%en0"))
	assert.Empty(t, model.AuthCooldownAddress("not-an-address"))
	// The admin finds the client by any address of its /64 or by a prefix.
	for _, address := range []string{"2001:db8:1:2::4", "2001:db8:1:2:ffff::9", "2001:db8:1:", "2001:db8:1:2::/64"} {
		rows, total, err := model.ListActiveAuthCooldowns(model.AuthCooldownQuery{Address: address, Limit: 10})
		require.NoError(t, err, address)
		require.EqualValues(t, 1, total, address)
		assert.Equal(t, "2001:db8:1:2::/64", rows[0].Address, address)
	}
	_, total, err := model.ListActiveAuthCooldowns(model.AuthCooldownQuery{Address: "2001:db8:1:3::4", Limit: 10})
	require.NoError(t, err)
	assert.Zero(t, total)

	// The admin's own limits apply, and a value out of range falls back.
	setting := operation_setting.GetAuthProtectionSetting()
	setting.FailureThreshold, setting.FirstCooldownMinutes, setting.RepeatCooldownMinutes = 3, 1, 0
	assert.Empty(t, fail(2, "203.0.113.30").Code)
	assert.EqualValues(t, 60, fail(1, "203.0.113.30").CooldownSeconds)
	require.NoError(t, model.DB.Model(&model.AuthCooldown{}).Where("address = ?", "203.0.113.30").
		Update("cooldown_until", common.GetTimestamp()-1).Error)
	assert.EqualValues(t, 3*60*60, fail(3, "203.0.113.30").CooldownSeconds)

	// Switched off: nothing is counted and a running cooldown is not applied.
	setting.CooldownEnabled = false
	assert.Empty(t, fail(12, "203.0.113.40").Code)
	assert.True(t, loginAttempt(t, user.Username, "enrollment-password", ip).Success)

	// Old state and history are removed.
	setting.CooldownEnabled = true
	require.NoError(t, model.DeleteStaleAuthCooldowns(time.Now().Add(100*24*time.Hour)))
	var states, records int64
	require.NoError(t, model.DB.Model(&model.AuthCooldown{}).Count(&states).Error)
	require.NoError(t, model.DB.Model(&model.AuthCooldownRecord{}).Count(&records).Error)
	assert.Zero(t, states)
	assert.Zero(t, records)
}

// Requests sent in parallel all pass the check at the start of the handler.
// They must not get more guesses than the threshold allows.
func TestLoginCooldownCoversRequestsInFlight(t *testing.T) {
	user := setupAuthProtectionTest(t)
	const ip = "203.0.113.60"
	policy := model.AuthCooldownPolicy{Threshold: 10, First: 15 * time.Minute, Repeat: 3 * time.Hour}
	// The other requests of the burst complete the round while this one,
	// which carries the right password, is at its credential lookup.
	started := false
	require.NoError(t, model.DB.Callback().Query().Before("gorm:query").Register("cooldown_during_login", func(tx *gorm.DB) {
		if started || tx.Statement.Table != "users" {
			return
		}
		started = true
		for failure := 1; failure <= policy.Threshold; failure++ {
			seconds, began, err := model.RecordAuthFailure(model.AuthCooldownLogin, ip, policy)
			require.NoError(t, err)
			assert.Equal(t, failure == policy.Threshold, began)
			assert.Equal(t, failure == policy.Threshold, seconds > 0)
		}
	}))
	t.Cleanup(func() { _ = model.DB.Callback().Query().Remove("cooldown_during_login") })
	var before, sessions int64
	require.NoError(t, model.DB.Model(&model.UserSession{}).Count(&before).Error)
	refused := loginAttempt(t, user.Username, "enrollment-password", ip)
	require.True(t, started)
	assert.False(t, refused.Success)
	assert.Equal(t, "auth_cooldown", refused.Code)
	require.NoError(t, model.DB.Model(&model.UserSession{}).Count(&sessions).Error)
	assert.Equal(t, before, sessions, "the refused request must not sign in")

	// A wrong password of the burst that is counted after the cooldown began
	// gets the cooldown answer too, and neither extends it nor adds a record.
	seconds, began, err := model.RecordAuthFailure(model.AuthCooldownLogin, ip, policy)
	require.NoError(t, err)
	assert.False(t, began)
	assert.InDelta(t, 15*60, seconds, 2)
	var state model.AuthCooldown
	require.NoError(t, model.DB.Where("address = ?", ip).First(&state).Error)
	assert.Equal(t, 1, state.Strikes)
	assert.Zero(t, state.Failures)
	var records int64
	require.NoError(t, model.DB.Model(&model.AuthCooldownRecord{}).Count(&records).Error)
	assert.EqualValues(t, 1, records)
	// A known address is not inserted again on every failure.
	var rows int64
	require.NoError(t, model.DB.Model(&model.AuthCooldown{}).Where("address = ?", ip).Count(&rows).Error)
	assert.EqualValues(t, 1, rows)
}

// A burst of failures from an address seen for the first time arrives on
// several connections at once. The address gets one row, every failure is
// counted once, the round completes once, and no request fails on a lock.
func TestLoginCooldownCountsParallelFailures(t *testing.T) {
	setupAuthProtectionTest(t)
	const ip = "203.0.113.61"
	const burst = 25
	policy := model.AuthCooldownPolicy{Threshold: 10, First: 15 * time.Minute, Repeat: 3 * time.Hour}
	type outcome struct {
		seconds int64
		started bool
		err     error
	}
	outcomes := make([]outcome, burst)
	start := make(chan struct{})
	var group sync.WaitGroup
	for index := range outcomes {
		group.Add(1)
		go func() {
			defer group.Done()
			<-start
			seconds, started, err := model.RecordAuthFailure(model.AuthCooldownLogin, ip, policy)
			outcomes[index] = outcome{seconds, started, err}
		}()
	}
	close(start)
	group.Wait()

	counted, begun := 0, 0
	for _, result := range outcomes {
		require.NoError(t, result.err)
		if result.started {
			begun++
			assert.EqualValues(t, 15*60, result.seconds)
		}
		if result.seconds == 0 {
			counted++
		}
	}
	assert.Equal(t, 1, begun, "the round completes once")
	assert.Equal(t, policy.Threshold-1, counted, "the failures before the last of the round get no cooldown")

	var states []model.AuthCooldown
	require.NoError(t, model.DB.Where("address = ?", ip).Find(&states).Error)
	require.Len(t, states, 1)
	assert.Equal(t, 1, states[0].Strikes)
	assert.Zero(t, states[0].Failures, "failures that arrive during the cooldown are not carried into the next round")
	assert.Greater(t, states[0].CooldownUntil, common.GetTimestamp())
	var records []model.AuthCooldownRecord
	require.NoError(t, model.DB.Where("address = ?", ip).Find(&records).Error)
	require.Len(t, records, 1)
	assert.Equal(t, policy.Threshold, records[0].Failures)
	assert.Equal(t, 1, records[0].Strike)
}

// solveSignupQuestion works the question out the way a visitor would.
func solveSignupQuestion(t *testing.T, question string) string {
	t.Helper()
	var a, b int
	var operator string
	_, err := fmt.Sscanf(question, "%d %s %d", &a, &operator, &b)
	require.NoError(t, err, question)
	switch operator {
	case "+":
		return strconv.Itoa(a + b)
	case "−":
		return strconv.Itoa(a - b)
	case "×":
		return strconv.Itoa(a * b)
	case "÷":
		require.Zero(t, a%b, question)
		return strconv.Itoa(a / b)
	}
	t.Fatalf("unknown question %q", question)
	return ""
}

// requestSignupEmail runs the two handlers of POST /api/verification.
func requestSignupEmail(c *gin.Context) {
	CheckSignupEmailRequest(c)
	if !c.IsAborted() {
		SendAnonymousEmail(c)
	}
}

// humanSignupBehavior is the trace of a person typing answer.
func humanSignupBehavior(answer string) *service.SignupBehavior {
	behavior := &service.SignupBehavior{}
	for i := range answer {
		behavior.Keys = append(behavior.Keys, service.SignupKeystroke{Gap: 140 + 37*i, Hold: 80 + 9*i})
	}
	for i := range 12 {
		behavior.Pointer = append(behavior.Pointer, [3]int{i * 60, 100 + i*17 + i*i, 300 - i*9 + (i%3)*4})
	}
	return behavior
}

// agedSignupChallenge returns a question that was issued long enough ago.
func agedSignupChallenge(t *testing.T, ip string) (token, answer string) {
	t.Helper()
	result := authProtectionRequest(t, "GET", "/api/user/register/challenge", "", ip, GetSignupChallenge)
	require.True(t, result.Success, result.Message)
	require.True(t, result.Data.Enabled)
	require.NoError(t, model.DB.Model(&model.AuthFlow{}).Where("purpose = ?", model.AuthFlowPurposeSignupChallenge).
		Update("created_at", time.Now().Add(-5*time.Second)).Error)
	return result.Data.Token, solveSignupQuestion(t, result.Data.Question)
}

func TestRegisterRequiresSignupVerification(t *testing.T) {
	setupAuthProtectionTest(t)
	const ip = "203.0.113.50"
	human := humanSignupBehavior
	challenge := func(t *testing.T) (token, answer string) {
		t.Helper()
		return agedSignupChallenge(t, ip)
	}
	register := func(t *testing.T, username, token, answer string, behavior *service.SignupBehavior) authProtectionResult {
		t.Helper()
		body, err := common.Marshal(map[string]any{
			"username": username, "password": "registration-password",
			"challenge_token": token, "challenge_answer": answer, "behavior": behavior,
		})
		require.NoError(t, err)
		return authProtectionRequest(t, "POST", "/api/user/register", string(body), ip, Register)
	}
	userExists := func(username string) bool {
		var count int64
		require.NoError(t, model.DB.Model(&model.User{}).Where("username = ?", username).Count(&count).Error)
		return count > 0
	}
	assertRejected := func(t *testing.T, result authProtectionResult, username string) {
		t.Helper()
		assert.False(t, result.Success)
		assert.Equal(t, "signup_verification_failed", result.Code)
		assert.False(t, userExists(username))
	}

	// No question, a wrong answer and a made-up token are all rejected.
	assertRejected(t, register(t, "no-question", "", "", nil), "no-question")
	token, answer := challenge(t)
	assertRejected(t, register(t, "wrong-answer", token, answer+"1", human(answer+"1")), "wrong-answer")
	// The failed attempt used the question up.
	assertRejected(t, register(t, "replay", token, answer, human(answer)), "replay")
	assertRejected(t, register(t, "forged", "not-a-token", "1", human("1")), "forged")

	// An answer that arrives faster than a person can type is rejected.
	fast := authProtectionRequest(t, "GET", "/api/user/register/challenge", "", ip, GetSignupChallenge)
	assertRejected(t, register(t, "too-fast", fast.Data.Token, solveSignupQuestion(t, fast.Data.Question), human("12")), "too-fast")

	// An expired question is rejected.
	token, answer = challenge(t)
	require.NoError(t, model.DB.Model(&model.AuthFlow{}).Where("purpose = ? AND consumed_at IS NULL", model.AuthFlowPurposeSignupChallenge).
		Update("expires_at", time.Now().Add(-time.Second)).Error)
	assertRejected(t, register(t, "expired", token, answer, human(answer)), "expired")

	// A right answer without any trace of a person typing it is rejected.
	token, answer = challenge(t)
	assertRejected(t, register(t, "no-behavior", token, answer, nil), "no-behavior")

	// A person passes, once.
	token, answer = challenge(t)
	passed := register(t, "real-person", token, answer, human(answer))
	require.True(t, passed.Success, passed.Message)
	assert.True(t, userExists("real-person"))
	assertRejected(t, register(t, "second-use", token, answer, human(answer)), "second-use")

	// With behaviour checks off the right answer is enough.
	setting := operation_setting.GetAuthProtectionSetting()
	setting.RegisterBehaviorEnabled = false
	token, answer = challenge(t)
	require.True(t, register(t, "answer-only", token, answer, nil).Success)
	setting.RegisterBehaviorEnabled = true

	// Eight failures so far; the tenth starts the sign-up cooldown, which
	// also stops new questions. Signing in is a separate flow.
	assertRejected(t, register(t, "ninth", "", "", nil), "ninth")
	tenth := register(t, "tenth", "", "", nil)
	assert.Equal(t, "auth_cooldown", tenth.Code)
	assert.EqualValues(t, 15*60, tenth.CooldownSeconds)
	assert.Equal(t, "auth_cooldown", authProtectionRequest(t, "GET", "/api/user/register/challenge", "", ip, GetSignupChallenge).Code)
	assert.Equal(t, "auth_cooldown", register(t, "cooling", "", "", nil).Code)
	assert.True(t, loginAttempt(t, "real-person", "registration-password", ip).Success)
	remaining, err := model.AuthCooldownRemaining(model.AuthCooldownRegister, ip)
	require.NoError(t, err)
	assert.InDelta(t, 15*60, remaining, 2)

	// With the question switched off registration works as before.
	setting.RegisterChallengeEnabled = false
	off := authProtectionRequest(t, "GET", "/api/user/register/challenge", "", "203.0.113.51", GetSignupChallenge)
	assert.True(t, off.Success)
	assert.False(t, off.Data.Enabled)
	body := `{"username":"plain-signup","password":"registration-password"}`
	assert.True(t, authProtectionRequest(t, "POST", "/api/user/register", body, "203.0.113.51", Register).Success)
}

// With email verification on, the question comes before the email: a visitor
// who did not pass it makes the server send nothing, and one who did needs no
// second question to create the account.
func TestSignupQuestionIsAnsweredBeforeTheVerificationEmail(t *testing.T) {
	setupAuthProtectionTest(t)
	common.EmailVerificationEnabled = true
	const ip, email = "203.0.113.60", "question@example.org"
	configureEmailDelivery(t, map[string]string{"EmailProvider": "resend", "ResendApiKey": "test-key", "ResendFrom": "sender@example.org"})
	t.Cleanup(func() { common.DeleteKey(email, common.EmailVerificationPurpose) })
	var codes []string
	codePattern := regexp.MustCompile(`<strong>([0-9a-f]{6})</strong>`)
	http.DefaultTransport = emailHTTPTransport(func(req *http.Request) (*http.Response, error) {
		var mail struct{ HTML string }
		if err := common.DecodeJson(req.Body, &mail); err != nil {
			return nil, err
		}
		if match := codePattern.FindStringSubmatch(mail.HTML); len(match) == 2 {
			codes = append(codes, match[1])
		}
		return &http.Response{StatusCode: http.StatusOK, Body: io.NopCloser(strings.NewReader(`{"id":"test-email"}`))}, nil
	})
	send := func(t *testing.T, address, token, answer string, behavior *service.SignupBehavior) authProtectionResult {
		t.Helper()
		body, err := common.Marshal(map[string]any{
			"email": address, "challenge_token": token, "challenge_answer": answer, "behavior": behavior,
		})
		require.NoError(t, err)
		result := authProtectionRequest(t, "POST", "/api/verification", string(body), ip, requestSignupEmail)
		require.NoError(t, WaitForAccountEmails(t.Context()))
		return result
	}
	assertRejected := func(t *testing.T, result authProtectionResult) {
		t.Helper()
		assert.False(t, result.Success)
		assert.Equal(t, "signup_verification_failed", result.Code)
		assert.Empty(t, codes, "no email may be sent")
	}

	assertRejected(t, send(t, email, "", "", nil))
	token, answer := agedSignupChallenge(t, ip)
	assertRejected(t, send(t, email, token, answer+"1", humanSignupBehavior(answer+"1")))
	assertRejected(t, send(t, email, token, answer, humanSignupBehavior(answer))) // used up above
	token, answer = agedSignupChallenge(t, ip)
	require.NoError(t, model.DB.Model(&model.AuthFlow{}).Where("purpose = ? AND consumed_at IS NULL", model.AuthFlowPurposeSignupChallenge).
		Update("expires_at", time.Now().Add(-time.Second)).Error)
	assertRejected(t, send(t, email, token, answer, humanSignupBehavior(answer)))
	token, answer = agedSignupChallenge(t, ip)
	assertRejected(t, send(t, email, token, answer, nil))

	// An address that cannot be used leaves the question for the next try.
	token, answer = agedSignupChallenge(t, ip)
	invalid := send(t, "not-an-address", token, answer, humanSignupBehavior(answer))
	assert.False(t, invalid.Success)
	assert.Equal(t, "EMAIL_ADDRESS_REJECTED", invalid.Code)
	sent := send(t, email, token, answer, humanSignupBehavior(answer))
	require.True(t, sent.Success, sent.Message)
	require.Len(t, codes, 1)
	// The answer pays for one email only.
	assert.Equal(t, "signup_verification_failed", send(t, email, token, answer, humanSignupBehavior(answer)).Code)
	require.Len(t, codes, 1)

	register := func(t *testing.T, username, code string) authProtectionResult {
		t.Helper()
		body, err := common.Marshal(map[string]any{
			"username": username, "password": "registration-password", "email": email, "verification_code": code,
		})
		require.NoError(t, err)
		return authProtectionRequest(t, "POST", "/api/user/register", string(body), ip, Register)
	}
	created := register(t, "email-user", codes[0])
	require.True(t, created.Success, created.Message)

	// Six failures so far. Guessed codes count like wrong answers, and the
	// cooldown they start stops both requests.
	for range 3 {
		guess := register(t, "guesser", "ffffff")
		assert.False(t, guess.Success)
		assert.Empty(t, guess.Code)
	}
	assert.Equal(t, "auth_cooldown", register(t, "guesser", "ffffff").Code)
	assert.Equal(t, "auth_cooldown", send(t, email, "", "", nil).Code)
	assert.Len(t, codes, 1)
}

// A new account gets one key that works at once, whether or not the site lets
// users have the Auto groups. The key is not part of the signup response.
func TestRegisterCreatesWorkingDefaultKey(t *testing.T) {
	setupAuthProtectionTest(t)
	disableAuthProtectionForTest(t)
	// Initializes the quoted column names, which the API key lookup needs.
	t.Setenv("LOG_SQL_DSN", "")
	require.NoError(t, model.InitLogDB())
	constant.GenerateDefaultToken = true
	usableGroups, autoGroups := setting.UserUsableGroups2JSONString(), setting.AutoGroups2JsonString()
	t.Cleanup(func() {
		require.NoError(t, setting.UpdateUserUsableGroupsByJSONString(usableGroups))
		require.NoError(t, setting.UpdateAutoGroupsByJsonString(autoGroups))
	})
	require.NoError(t, setting.UpdateAutoGroupsByJsonString(`["default"]`))
	for username, tt := range map[string]struct{ usable, wantGroup string }{
		"plain-user": {usable: `{"default":"Default"}`, wantGroup: ""},
		"auto-user":  {usable: `{"default":"Default","auto":"Auto"}`, wantGroup: "auto"},
	} {
		t.Run(username, func(t *testing.T) {
			require.NoError(t, setting.UpdateUserUsableGroupsByJSONString(tt.usable))
			recorder := httptest.NewRecorder()
			c, engine := gin.CreateTestContext(recorder)
			c.Request = httptest.NewRequest(http.MethodPost, "/api/user/register", strings.NewReader(`{"username":"`+username+`","password":"registration-password"}`))
			Register(c)
			var user model.User
			require.NoError(t, model.DB.Where("username = ?", username).First(&user).Error, recorder.Body.String())
			var tokens []model.Token
			require.NoError(t, model.DB.Where("user_id = ?", user.Id).Find(&tokens).Error)
			require.Len(t, tokens, 1)
			assert.Equal(t, tt.wantGroup, tokens[0].Group)
			assert.Len(t, tokens[0].Key, 48)
			assert.NotContains(t, recorder.Body.String(), tokens[0].Key)

			engine.GET("/v1/chat/completions", middleware.TokenAuth(), func(c *gin.Context) { c.Status(http.StatusOK) })
			request := httptest.NewRequest(http.MethodGet, "/v1/chat/completions", nil)
			request.Header.Set("Authorization", "Bearer sk-"+tokens[0].Key)
			answer := httptest.NewRecorder()
			engine.ServeHTTP(answer, request)
			assert.Equal(t, http.StatusOK, answer.Code, answer.Body.String())
		})
	}
}
