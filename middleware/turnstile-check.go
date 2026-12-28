package middleware

import (
	"io"
	"net"
	"net/http"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/gin-gonic/gin"
)

// TurnstileHeader carries the token. A header, unlike the URL, does not end
// up in the logs of proxies.
const TurnstileHeader = "X-Turnstile-Token"

// The widget names the action it was shown for, and Cloudflare signs it. A
// token of one form is therefore worthless in another.
const (
	TurnstileLogin             = "login"
	TurnstileSignup            = "signup"
	TurnstileSignupEmail       = "signup_email"
	TurnstilePasswordReset     = "password_reset"
	TurnstileEmailBinding      = "email_binding"
	TurnstileNotificationEmail = "notification_email"
	TurnstileCheckin           = "checkin"
)

var turnstileClient = &http.Client{
	Timeout: 10 * time.Second,
	CheckRedirect: func(_ *http.Request, _ []*http.Request) error {
		return http.ErrUseLastResponse
	},
}

func TurnstileEnabled() bool {
	common.OptionMapRWMutex.RLock()
	defer common.OptionMapRWMutex.RUnlock()
	return common.TurnstileCheckEnabled
}

// HasTurnstileToken reports whether the page sent a token, valid or not.
func HasTurnstileToken(c *gin.Context) bool {
	return strings.TrimSpace(c.GetHeader(TurnstileHeader)) != ""
}

// TurnstileCheck requires a token of the action while Turnstile is on.
func TurnstileCheck(action string) gin.HandlerFunc {
	return func(c *gin.Context) {
		if TurnstileEnabled() && !PassTurnstile(c, action) {
			c.Abort()
		}
	}
}

// PassTurnstile verifies the token of the request. It writes the response
// when it returns false.
func PassTurnstile(c *gin.Context, action string) bool {
	token := strings.TrimSpace(c.GetHeader(TurnstileHeader))
	if token == "" {
		common.ApiErrorStatus(c, http.StatusOK, common.NewMessage("Turnstile token is empty"), gin.H{"code": "turnstile_required"})
		return false
	}
	common.OptionMapRWMutex.RLock()
	secret := common.TurnstileSecretKey
	common.OptionMapRWMutex.RUnlock()
	if !verifyTurnstile(c, secret, token, action) {
		common.ApiErrorStatus(c, http.StatusOK, common.NewMessage("Turnstile verification failed, please refresh and try again!"), gin.H{"code": "turnstile_failed"})
		return false
	}
	return true
}

func verifyTurnstile(c *gin.Context, secret, token, action string) bool {
	if strings.TrimSpace(secret) == "" || len(token) > 2048 {
		return false
	}
	form := url.Values{
		"secret":   {secret},
		"response": {token},
		"remoteip": {c.ClientIP()},
	}
	req, err := http.NewRequestWithContext(c.Request.Context(), http.MethodPost,
		"https://challenges.cloudflare.com/turnstile/v0/siteverify", strings.NewReader(form.Encode()))
	if err != nil {
		return false
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	resp, err := turnstileClient.Do(req)
	if err != nil {
		common.SysError(common.LogText("Turnstile verification request failed"))
		return false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		common.SysError(common.LogText("Turnstile verification returned HTTP %d", resp.StatusCode))
		return false
	}
	var result struct {
		Success  bool   `json:"success"`
		Action   string `json:"action"`
		Hostname string `json:"hostname"`
		Metadata struct {
			TestingKey bool `json:"result_with_testing_key"`
		} `json:"metadata"`
	}
	if common.DecodeJsonBody(io.LimitReader(resp.Body, 64<<10), &result) != nil || !result.Success {
		return false
	}
	// The published testing keys answer for example.com and name no action.
	if result.Metadata.TestingKey {
		return true
	}
	if result.Action != action {
		common.SysLog(common.LogText("Turnstile token refused: issued for action %q, used for %q", result.Action, action))
		return false
	}
	if turnstileHostAllowed(c, result.Hostname) {
		return true
	}
	common.SysError(common.LogText("Turnstile token came from the website %q, which this site does not list", result.Hostname))
	// A wrong list of websites must not lock the administrator out of the
	// page where it is corrected.
	return action == TurnstileLogin || action == TurnstileCheckin
}

// turnstileHostAllowed compares the website that showed the widget with the
// configured list, or without one with the addresses of this site. While
// neither is configured there is nothing to compare with.
func turnstileHostAllowed(c *gin.Context, hostname string) bool {
	hostname = strings.ToLower(strings.TrimSpace(hostname))
	listed := strings.FieldsFunc(operation_setting.GetAuthProtectionSetting().TurnstileHostnames, func(r rune) bool {
		return r == ',' || r == ';' || r == ' ' || r == '\n' || r == '\r' || r == '\t'
	})
	if len(listed) > 0 {
		return slices.ContainsFunc(listed, func(entry string) bool { return hostOf(entry) == hostname })
	}
	common.OptionMapRWMutex.RLock()
	site := hostOf(system_setting.ServerAddress)
	common.OptionMapRWMutex.RUnlock()
	if site == "" || site == "localhost" || net.ParseIP(site) != nil {
		return true
	}
	return hostname == site || hostname == hostOf(c.Request.Host)
}

// hostOf returns the lower-case host name of a URL, "host:port" or host.
func hostOf(address string) string {
	address = strings.TrimSpace(address)
	if !strings.Contains(address, "://") {
		address = "https://" + address
	}
	parsed, err := url.Parse(address)
	if err != nil {
		return ""
	}
	return strings.ToLower(parsed.Hostname())
}
