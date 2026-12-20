package operation_setting

import (
	"time"

	"github.com/QuantumNous/new-api/setting/config"
)

// AuthProtectionSetting holds the sign-in and sign-up abuse controls.
type AuthProtectionSetting struct {
	// A client address that keeps failing is refused for a while.
	CooldownEnabled       bool `json:"cooldown_enabled"`
	FailureThreshold      int  `json:"failure_threshold"`
	FirstCooldownMinutes  int  `json:"first_cooldown_minutes"`
	RepeatCooldownMinutes int  `json:"repeat_cooldown_minutes"`
	// Sign-up asks an arithmetic question and checks how the answer was typed
	// and how the pointer moved.
	RegisterChallengeEnabled bool `json:"register_challenge_enabled"`
	RegisterBehaviorEnabled  bool `json:"register_behavior_enabled"`
}

const (
	defaultAuthFailureThreshold      = 10
	defaultAuthFirstCooldownMinutes  = 15
	defaultAuthRepeatCooldownMinutes = 180
	maxAuthCooldownMinutes           = 30 * 24 * 60
)

var authProtectionSetting = AuthProtectionSetting{
	CooldownEnabled:          true,
	FailureThreshold:         defaultAuthFailureThreshold,
	FirstCooldownMinutes:     defaultAuthFirstCooldownMinutes,
	RepeatCooldownMinutes:    defaultAuthRepeatCooldownMinutes,
	RegisterChallengeEnabled: true,
	RegisterBehaviorEnabled:  true,
}

func init() {
	config.GlobalConfig.Register("auth_protection", &authProtectionSetting)
}

func GetAuthProtectionSetting() *AuthProtectionSetting {
	return &authProtectionSetting
}

// CooldownPolicy returns the limits in force. A value outside its range falls
// back to the default, so a bad setting cannot switch the control off.
func (s *AuthProtectionSetting) CooldownPolicy() (threshold int, first, repeat time.Duration) {
	threshold = s.FailureThreshold
	if threshold < 1 || threshold > 1000 {
		threshold = defaultAuthFailureThreshold
	}
	firstMinutes, repeatMinutes := s.FirstCooldownMinutes, s.RepeatCooldownMinutes
	if firstMinutes < 1 || firstMinutes > maxAuthCooldownMinutes {
		firstMinutes = defaultAuthFirstCooldownMinutes
	}
	if repeatMinutes < 1 || repeatMinutes > maxAuthCooldownMinutes {
		repeatMinutes = defaultAuthRepeatCooldownMinutes
	}
	return threshold, time.Duration(firstMinutes) * time.Minute, time.Duration(repeatMinutes) * time.Minute
}
