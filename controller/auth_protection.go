package controller

import (
	"errors"
	"math"
	"net/http"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// The cooldown belongs to the client address, never to an account, so the
// answer is the same whichever account the request names.
func writeAuthCooldown(c *gin.Context, seconds int64) {
	c.Header("Retry-After", strconv.FormatInt(seconds, 10))
	common.ApiErrorStatus(c, http.StatusOK,
		common.NewMessage("Too many failed attempts. Try again in {{minutes}} minutes.", map[string]any{
			"minutes": int64(math.Ceil(float64(seconds) / 60)),
		}),
		gin.H{"code": "auth_cooldown", "cooldown_seconds": seconds},
	)
}

// refuseDuringAuthCooldown answers a client that is cooling down in flow and
// reports whether it did. A database error lets the request through: the
// handler that follows needs the database as well.
func refuseDuringAuthCooldown(c *gin.Context, flow string) bool {
	if !operation_setting.GetAuthProtectionSetting().CooldownEnabled {
		return false
	}
	remaining, err := model.AuthCooldownRemaining(flow, c.ClientIP())
	if err != nil {
		common.SysError(common.LogText("failed to read the %s cooldown of %s: %s", flow, c.ClientIP(), err.Error()))
		return false
	}
	if remaining <= 0 {
		return false
	}
	writeAuthCooldown(c, remaining)
	return true
}

// countAuthFailure records a failed attempt of the client. When the client
// has to wait, because this failure started a cooldown or one began while the
// request was being checked, the response is written here and true is
// returned; otherwise the caller writes its own error.
func countAuthFailure(c *gin.Context, flow string) bool {
	setting := operation_setting.GetAuthProtectionSetting()
	if !setting.CooldownEnabled {
		return false
	}
	threshold, first, repeat := setting.CooldownPolicy()
	seconds, started, err := model.RecordAuthFailure(flow, c.ClientIP(), model.AuthCooldownPolicy{Threshold: threshold, First: first, Repeat: repeat})
	if err != nil {
		common.SysError(common.LogText("failed to count a %s failure of %s: %s", flow, c.ClientIP(), err.Error()))
		return false
	}
	if seconds <= 0 {
		return false
	}
	if started {
		common.SysLog(common.LogText("%s cooldown started: address=%s seconds=%d", flow, model.AuthCooldownAddress(c.ClientIP()), seconds))
	}
	writeAuthCooldown(c, seconds)
	return true
}

// GetSignupChallenge issues the arithmetic question of the sign-up form.
func GetSignupChallenge(c *gin.Context) {
	setting := operation_setting.GetAuthProtectionSetting()
	if !setting.RegisterChallengeEnabled {
		common.ApiSuccess(c, gin.H{"enabled": false})
		return
	}
	if refuseDuringAuthCooldown(c, model.AuthCooldownRegister) {
		return
	}
	token, question, err := service.IssueSignupChallenge()
	if err != nil {
		common.SysError(common.LogText("failed to issue a sign-up challenge: %s", err.Error()))
		common.ApiErrorT(c, "Database error, please contact the administrator")
		return
	}
	common.ApiSuccess(c, gin.H{
		"enabled":    true,
		"behavior":   setting.RegisterBehaviorEnabled,
		"token":      token,
		"question":   question,
		"expires_in": int64(service.SignupChallengeTTL.Seconds()),
	})
}

type signupVerificationInput struct {
	ChallengeToken  string                  `json:"challenge_token"`
	ChallengeAnswer string                  `json:"challenge_answer"`
	Behavior        *service.SignupBehavior `json:"behavior"`
}

// passSignupVerification checks the sign-up question and behaviour. It writes
// the response and returns false when the visitor did not pass.
func passSignupVerification(c *gin.Context, input signupVerificationInput) bool {
	setting := operation_setting.GetAuthProtectionSetting()
	if !setting.RegisterChallengeEnabled {
		return true
	}
	behavior := input.Behavior
	if setting.RegisterBehaviorEnabled && behavior == nil {
		behavior = &service.SignupBehavior{}
	}
	if !setting.RegisterBehaviorEnabled {
		behavior = nil
	}
	reason, err := service.VerifySignupChallenge(input.ChallengeToken, input.ChallengeAnswer, behavior)
	if err != nil {
		common.SysError(common.LogText("failed to verify a sign-up challenge: %s", err.Error()))
		common.ApiErrorT(c, "Database error, please contact the administrator")
		return false
	}
	if reason == "" {
		return true
	}
	common.SysLog(common.LogText("sign-up verification failed: address=%s check=%s", model.AuthCooldownAddress(c.ClientIP()), reason))
	if !countAuthFailure(c, model.AuthCooldownRegister) {
		common.ApiErrorStatus(c, http.StatusOK, common.NewMessage("Verification failed. Answer the new question and try again."), gin.H{"code": "signup_verification_failed"})
	}
	return false
}

func authCooldownQuery(c *gin.Context) model.AuthCooldownQuery {
	pageInfo := common.GetPageQuery(c)
	flow := c.Query("flow")
	if flow != model.AuthCooldownLogin && flow != model.AuthCooldownRegister {
		flow = ""
	}
	return model.AuthCooldownQuery{
		Flow: flow, Address: strings.TrimSpace(c.Query("address")),
		Offset: pageInfo.GetStartIdx(), Limit: pageInfo.GetPageSize(),
	}
}

// ListAuthCooldowns returns the client addresses that are refused now.
func ListAuthCooldowns(c *gin.Context) {
	rows, total, err := model.ListActiveAuthCooldowns(authCooldownQuery(c))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo := common.GetPageQuery(c)
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, gin.H{"page": pageInfo, "now": common.GetTimestamp()})
}

// ListAuthCooldownRecords returns the cooldown history.
func ListAuthCooldownRecords(c *gin.Context) {
	rows, total, err := model.ListAuthCooldownRecords(authCooldownQuery(c))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo := common.GetPageQuery(c)
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, gin.H{"page": pageInfo, "now": common.GetTimestamp()})
}

// ReleaseAuthCooldown ends one running cooldown early.
func ReleaseAuthCooldown(c *gin.Context) {
	id, err := strconv.Atoi(c.Param("id"))
	if err != nil || id <= 0 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	state, err := model.ReleaseAuthCooldown(id, c.GetInt("id"))
	if errors.Is(err, gorm.ErrRecordNotFound) {
		common.ApiErrorT(c, "The cooldown no longer exists")
		return
	}
	if err != nil {
		common.ApiError(c, err)
		return
	}
	recordManageAudit(c, "auth_cooldown.release", map[string]any{"flow": state.Flow, "address": state.Address})
	common.ApiSuccess(c, nil)
}
