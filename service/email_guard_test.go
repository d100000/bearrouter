package service

import (
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/i18n"
	"github.com/QuantumNous/new-api/model"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestEmailGuardNoticeSaysWhatHappenedAndWhatWasDone(t *testing.T) {
	require.NoError(t, i18n.Init())
	unused := model.EmailGuardAlert{Reason: emailAlertCodesUnused, Sent: 40, Used: 3}
	_, observed := emailGuardNotice(i18n.LangZhCN, unused, false)
	_, enforced := emailGuardNotice(i18n.LangZhCN, unused, true)
	assert.Contains(t, observed, "40")
	assert.Contains(t, observed, "只有 3 个")
	assert.Contains(t, observed, "只记录、不拦截")
	assert.Contains(t, enforced, "已暂停用邮箱注册")
	for _, lang := range []string{"en", "zh-CN", "zh-TW"} {
		subject, content := emailGuardNotice(lang, model.EmailGuardAlert{Reason: emailAlertVolume, Sent: 500}, true)
		assert.Contains(t, subject, common.SystemName)
		assert.Contains(t, content, "500")
		assert.NotContains(t, content, "email.guard")
	}
}

// Sign-up codes are short, so guessing one ends it. A reset link is not
// guessable, and wrong tries must not cancel it for its owner.
func TestWrongTriesEndASignupCodeOnly(t *testing.T) {
	const email = "tries@example.org"
	for purpose, want := range map[string]bool{common.EmailVerificationPurpose: false, common.PasswordResetPurpose: true} {
		common.RegisterVerificationCodeWithKey(email, "abc123", purpose)
		t.Cleanup(func() { common.DeleteKey(email, purpose) })
		for range 10 {
			assert.False(t, common.VerifyCodeWithKey(email, "ffffff", purpose))
		}
		assert.Equal(t, want, common.VerifyCodeWithKey(email, "abc123", purpose))
	}
}
