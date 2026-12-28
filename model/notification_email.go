package model

import (
	"errors"
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
)

const (
	NotificationEmailTTL         = 10 * time.Minute
	notificationEmailMaxAttempts = 5
)

var (
	ErrNotificationEmailCode   = errors.New("notification email code is invalid or has expired")
	ErrNotificationEmailLocked = errors.New("too many wrong notification email codes")
)

type notificationEmailState struct {
	Email    string `json:"email"`
	CodeHash string `json:"code_hash"`
	Attempts int    `json:"attempts"`
}

// CreateNotificationEmail stores the code that confirms an address and
// returns the token of the confirmation.
func CreateNotificationEmail(userId int, email, codeHash string) (string, error) {
	payload, err := common.Marshal(notificationEmailState{Email: email, CodeHash: codeHash})
	if err != nil {
		return "", err
	}
	token, _, err := CreateAuthFlow(AuthFlowCreate{
		Purpose: AuthFlowPurposeNotificationEmail, UserId: userId, Payload: string(payload),
		ExpiresAt: time.Now().Add(NotificationEmailTTL),
	})
	return token, err
}

// ConfirmNotificationEmail records the address as confirmed by its owner and
// returns it. Every try is counted before the code is compared.
func ConfirmNotificationEmail(userId int, token, code string) (string, error) {
	match := AuthFlowMatch{Purpose: AuthFlowPurposeNotificationEmail, UserId: userId}
	flow, err := GetAuthFlow(token, match)
	if err != nil {
		return "", notificationEmailFlowError(err)
	}
	var state notificationEmailState
	if err := common.UnmarshalJsonStr(flow.Payload, &state); err != nil {
		return "", ErrNotificationEmailCode
	}
	if state.Attempts >= notificationEmailMaxAttempts {
		return "", ErrNotificationEmailLocked
	}
	state.Attempts++
	payload, err := common.Marshal(state)
	if err != nil {
		return "", err
	}
	counted, err := UpdateAuthFlowPayload(token, match, flow.Payload, string(payload))
	if err != nil {
		return "", err
	}
	// Another try was counted at the same moment; this one was not checked.
	if !counted {
		return "", ErrNotificationEmailCode
	}
	if !common.ValidatePasswordAndHash(code, state.CodeHash) {
		if state.Attempts >= notificationEmailMaxAttempts {
			return "", ErrNotificationEmailLocked
		}
		return "", ErrNotificationEmailCode
	}
	_, err = ConsumeAuthFlowWithAction(token, match, func(tx *gorm.DB, _ *AuthFlow) error {
		var user User
		if err := lockForUpdate(tx).Select("id", "setting").Where("id = ?", userId).First(&user).Error; err != nil {
			return err
		}
		setting := user.GetSetting()
		setting.NotificationEmailVerified = state.Email
		user.SetSetting(setting)
		return tx.Model(&User{}).Where("id = ?", userId).Update("setting", user.Setting).Error
	})
	if err != nil {
		return "", notificationEmailFlowError(err)
	}
	return state.Email, PublishUserAuthCache(userId)
}

func notificationEmailFlowError(err error) error {
	if errors.Is(err, ErrAuthFlowInvalid) || errors.Is(err, ErrAuthFlowExpired) || errors.Is(err, ErrAuthFlowConsumed) {
		return ErrNotificationEmailCode
	}
	return err
}
