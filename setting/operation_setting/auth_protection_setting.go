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

	// Account emails: sign-up codes, password resets, email binding and
	// notification addresses. A limit of 0 means no limit.
	EmailRecipientInterval int `json:"email_recipient_interval"`
	EmailRecipientHourly   int `json:"email_recipient_hourly"`
	EmailRecipientDaily    int `json:"email_recipient_daily"`
	EmailSourceHourly      int `json:"email_source_hourly"`
	EmailSourceDaily       int `json:"email_source_daily"`
	EmailDomainHourly      int `json:"email_domain_hourly"`
	EmailUnusedMinSent     int `json:"email_unused_min_sent"`
	EmailUsedMinPercent    int `json:"email_used_min_percent"`
	EmailVolumeMin         int `json:"email_volume_min"`
	EmailVolumeMultiple    int `json:"email_volume_multiple"`
	// Whether requests that look like abuse are refused or only recorded. The
	// limits of a single address always apply.
	EmailEscalationEnabled bool `json:"email_escalation_enabled"`

	// Websites a Turnstile token may come from. Empty means this site.
	TurnstileHostnames string `json:"turnstile_hostnames"`
}

// EmailLimits are the limits in force for account emails.
type EmailLimits struct {
	RecipientInterval, RecipientHourly, RecipientDaily int
	SourceHourly, SourceDaily, DomainHourly            int
	UnusedMinSent, UsedMinPercent                      int
	VolumeMin, VolumeMultiple                          int
	Enforced                                           bool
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

	EmailRecipientInterval: 60,
	EmailRecipientHourly:   3,
	EmailRecipientDaily:    5,
	EmailSourceHourly:      10,
	EmailSourceDaily:       30,
	EmailDomainHourly:      20,
	EmailUnusedMinSent:     30,
	EmailUsedMinPercent:    30,
	EmailVolumeMin:         100,
	EmailVolumeMultiple:    5,
}

var defaultAuthProtectionSetting = authProtectionSetting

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

// EmailLimits returns the limits in force. A value outside its range falls
// back to the default, so a bad setting cannot switch a limit off.
func (s *AuthProtectionSetting) EmailLimits() EmailLimits {
	pick := func(value, fallback, highest int) int {
		if value < 0 || value > highest {
			return fallback
		}
		return value
	}
	d := &defaultAuthProtectionSetting
	return EmailLimits{
		RecipientInterval: pick(s.EmailRecipientInterval, d.EmailRecipientInterval, 3600),
		RecipientHourly:   pick(s.EmailRecipientHourly, d.EmailRecipientHourly, 100_000),
		RecipientDaily:    pick(s.EmailRecipientDaily, d.EmailRecipientDaily, 100_000),
		SourceHourly:      pick(s.EmailSourceHourly, d.EmailSourceHourly, 100_000),
		SourceDaily:       pick(s.EmailSourceDaily, d.EmailSourceDaily, 100_000),
		DomainHourly:      pick(s.EmailDomainHourly, d.EmailDomainHourly, 100_000),
		UnusedMinSent:     pick(s.EmailUnusedMinSent, d.EmailUnusedMinSent, 100_000),
		UsedMinPercent:    pick(s.EmailUsedMinPercent, d.EmailUsedMinPercent, 100),
		VolumeMin:         pick(s.EmailVolumeMin, d.EmailVolumeMin, 100_000),
		VolumeMultiple:    pick(s.EmailVolumeMultiple, d.EmailVolumeMultiple, 100_000),
		Enforced:          s.EmailEscalationEnabled,
	}
}
