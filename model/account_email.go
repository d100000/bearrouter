package model

import (
	"errors"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// The actions that make the site send an email to an address the caller names.
const (
	AccountEmailSignup        = "signup"
	AccountEmailPasswordReset = "password_reset"
	AccountEmailBinding       = "email_binding"
	AccountEmailNotification  = "notification_email"
)

const (
	// AccountEmailSent was accepted. An anonymous request is recorded this
	// way even when no account matches, so that limits reveal nothing.
	AccountEmailSent = "sent"
	// AccountEmailLimited went to an address that had received enough.
	AccountEmailLimited = "limited"
	// AccountEmailEscalated looked like abuse and was refused.
	AccountEmailEscalated = "escalated"
	// AccountEmailFailed was accepted, but the mail server refused it.
	AccountEmailFailed = "failed"

	accountEmailRetention    = 30 * 24 * time.Hour
	emailGuardAlertRetention = 90 * 24 * time.Hour
)

// AccountEmail is one request to send an account email. The address itself is
// not stored, only a keyed hash of it.
type AccountEmail struct {
	Id        int64  `json:"id"`
	Purpose   string `json:"purpose" gorm:"type:varchar(32);not null"`
	Recipient string `json:"-" gorm:"type:char(64);not null;index:idx_account_email_recipient,priority:1"`
	Domain    string `json:"domain" gorm:"type:varchar(64);not null;index:idx_account_email_domain,priority:1"`
	// Source is the client network, or the account of a signed-in user.
	Source string `json:"source" gorm:"type:varchar(64);not null;index:idx_account_email_source,priority:1"`
	// Method is the human check that was passed.
	Method  string `json:"method" gorm:"type:varchar(16);not null;default:''"`
	Outcome string `json:"outcome" gorm:"type:varchar(16);not null"`
	// Risk names the sign of abuse, also when the email was sent.
	Risk      string `json:"risk" gorm:"type:varchar(16);not null;default:''"`
	CodeUsed  bool   `json:"code_used" gorm:"not null;default:false"`
	CreatedAt int64  `json:"created_at" gorm:"type:bigint;not null;autoCreateTime:false;index;index:idx_account_email_recipient,priority:2;index:idx_account_email_domain,priority:2;index:idx_account_email_source,priority:2"`
}

// EmailGuardAlert is one period in which the emails of the whole site looked
// like abuse.
type EmailGuardAlert struct {
	Id int64 `json:"id"`
	// HourBucket lets only one node open the period.
	HourBucket int64  `json:"-" gorm:"type:bigint;not null;uniqueIndex"`
	Reason     string `json:"reason" gorm:"type:varchar(16);not null"`
	Sent       int64  `json:"sent" gorm:"type:bigint;not null;default:0"`
	Used       int64  `json:"used" gorm:"type:bigint;not null;default:0"`
	StartedAt  int64  `json:"started_at" gorm:"type:bigint;not null;autoCreateTime:false"`
	EndsAt     int64  `json:"ends_at" gorm:"type:bigint;not null;index"`
}

// AccountEmailRecipient is the key an address is counted under. Spellings
// that reach the same mailbox share one key: a "+tag" is dropped, and Gmail
// ignores dots.
func AccountEmailRecipient(email string) (recipient, domain string) {
	local, domain, _ := strings.Cut(NormalizeEmail(email), "@")
	if base, _, tagged := strings.Cut(local, "+"); tagged && base != "" {
		local = base
	}
	if domain == "gmail.com" || domain == "googlemail.com" {
		local, domain = strings.ReplaceAll(local, ".", ""), "gmail.com"
	}
	recipient = common.GenerateHMAC("account-email:" + local + "@" + domain)
	if len(domain) > 64 {
		domain = domain[:64]
	}
	return recipient, domain
}

func CreateAccountEmail(row *AccountEmail) error {
	return DB.Create(row).Error
}

// UpdateAccountEmailOutcome replaces the provisional outcome of a row.
func UpdateAccountEmailOutcome(id int64, outcome, risk string) error {
	return DB.Model(&AccountEmail{}).Where("id = ?", id).Updates(map[string]any{"outcome": outcome, "risk": risk}).Error
}

// RecentAccountEmailTimes returns when the recipient was last sent emails,
// newest first, without the row itself. Password resets are counted apart, so
// that asking for sign-up codes cannot keep an owner from resetting a
// password.
func RecentAccountEmailTimes(row *AccountEmail, since int64, limit int) ([]int64, error) {
	query := DB.Model(&AccountEmail{}).
		Where("recipient = ? AND created_at > ? AND outcome = ? AND id <> ?", row.Recipient, since, AccountEmailSent, row.Id)
	if row.Purpose == AccountEmailPasswordReset {
		query = query.Where("purpose = ?", AccountEmailPasswordReset)
	} else {
		query = query.Where("purpose <> ?", AccountEmailPasswordReset)
	}
	var times []int64
	err := query.Order("created_at DESC").Limit(limit).Pluck("created_at", &times).Error
	return times, err
}

// CountAccountEmailsBySource counts the emails the same source sent since a
// time, without the row itself.
func CountAccountEmailsBySource(row *AccountEmail, since int64) (count int64, err error) {
	err = DB.Model(&AccountEmail{}).
		Where("source = ? AND created_at > ? AND outcome = ? AND id <> ?", row.Source, since, AccountEmailSent, row.Id).
		Count(&count).Error
	return count, err
}

func CountSignupEmailsByDomain(row *AccountEmail, since int64) (count int64, err error) {
	err = DB.Model(&AccountEmail{}).
		Where("domain = ? AND created_at > ? AND outcome = ? AND purpose = ? AND id <> ?", row.Domain, since, AccountEmailSent, AccountEmailSignup, row.Id).
		Count(&count).Error
	return count, err
}

// SignupCodeUse returns how many sign-up emails were sent in (from, to] and
// how many of their codes were entered.
func SignupCodeUse(from, to int64) (sent, used int64, err error) {
	query := func() *gorm.DB {
		return DB.Model(&AccountEmail{}).
			Where("created_at > ? AND created_at <= ? AND purpose = ? AND outcome = ?", from, to, AccountEmailSignup, AccountEmailSent)
	}
	if err = query().Count(&sent).Error; err != nil {
		return 0, 0, err
	}
	err = query().Where("code_used = ?", true).Count(&used).Error
	return sent, used, err
}

// AccountEmailVolume returns the emails sent in the last hour and, on
// average, in the same hour of the seven days before.
func AccountEmailVolume(now int64) (current int64, usual float64, err error) {
	const hour, day = int64(3600), int64(86400)
	count := func(to int64) (count int64, err error) {
		err = DB.Model(&AccountEmail{}).
			Where("created_at > ? AND created_at <= ? AND outcome = ?", to-hour, to, AccountEmailSent).Count(&count).Error
		return count, err
	}
	if current, err = count(now); err != nil {
		return 0, 0, err
	}
	var total int64
	for back := int64(1); back <= 7; back++ {
		past, err := count(now - back*day)
		if err != nil {
			return 0, 0, err
		}
		total += past
	}
	return current, float64(total) / 7, nil
}

// MarkSignupEmailUsed records that the code of the latest sign-up email to
// the address was entered.
func MarkSignupEmailUsed(email string) error {
	recipient, _ := AccountEmailRecipient(email)
	var row AccountEmail
	err := DB.Select("id").
		Where("recipient = ? AND purpose = ? AND outcome = ?", recipient, AccountEmailSignup, AccountEmailSent).
		Order("created_at DESC").Order("id DESC").First(&row).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return nil
	}
	if err != nil {
		return err
	}
	return DB.Model(&AccountEmail{}).Where("id = ?", row.Id).Update("code_used", true).Error
}

// ActiveEmailGuardAlert returns the period in force, or nil.
func ActiveEmailGuardAlert(now int64) (*EmailGuardAlert, error) {
	var alerts []EmailGuardAlert
	err := DB.Where("ends_at > ?", now).Order("id DESC").Limit(1).Find(&alerts).Error
	if err != nil || len(alerts) == 0 {
		return nil, err
	}
	return &alerts[0], nil
}

// RaiseEmailGuardAlert extends the period in force or opens a new one. opened
// is true for the one caller that opened it.
func RaiseEmailGuardAlert(reason string, sent, used, now int64, length time.Duration) (alert *EmailGuardAlert, opened bool, err error) {
	endsAt := now + int64(length/time.Second)
	alert, err = ActiveEmailGuardAlert(now)
	if err != nil {
		return nil, false, err
	}
	if alert != nil {
		alert.Sent, alert.Used, alert.EndsAt = sent, used, endsAt
		return alert, false, DB.Model(alert).Select("sent", "used", "ends_at").Updates(alert).Error
	}
	alert = &EmailGuardAlert{HourBucket: now / 3600, Reason: reason, Sent: sent, Used: used, StartedAt: now, EndsAt: endsAt}
	result := DB.Clauses(clause.OnConflict{DoNothing: true}).Create(alert)
	return alert, result.Error == nil && result.RowsAffected == 1, result.Error
}

// ListEmailGuardAlerts returns the latest periods.
func ListEmailGuardAlerts(limit int) (alerts []EmailGuardAlert, err error) {
	err = DB.Order("id DESC").Limit(limit).Find(&alerts).Error
	return alerts, err
}

// AccountEmailTotal is the number of requests that share a purpose, an
// outcome and a risk.
type AccountEmailTotal struct {
	Purpose string `json:"purpose"`
	Outcome string `json:"outcome"`
	Risk    string `json:"risk"`
	Total   int64  `json:"total"`
}

func AccountEmailTotals(since int64) (totals []AccountEmailTotal, err error) {
	err = DB.Model(&AccountEmail{}).Select("purpose, outcome, risk, COUNT(*) AS total").
		Where("created_at > ?", since).Group("purpose, outcome, risk").Scan(&totals).Error
	return totals, err
}

// DeleteOldAccountEmails removes records past their retention.
func DeleteOldAccountEmails(now time.Time) error {
	if err := DB.Where("created_at < ?", now.Add(-accountEmailRetention).Unix()).Delete(&AccountEmail{}).Error; err != nil {
		return err
	}
	return DB.Where("ends_at < ?", now.Add(-emailGuardAlertRetention).Unix()).Delete(&EmailGuardAlert{}).Error
}
