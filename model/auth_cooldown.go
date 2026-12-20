package model

import (
	"errors"
	"net/netip"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	AuthCooldownLogin    = "login"
	AuthCooldownRegister = "register"

	// Failures further apart than this belong to different rounds.
	authFailureWindow = time.Hour
	// A client that stays quiet this long after a cooldown starts again at
	// the first cooldown length.
	authStrikeReset = 24 * time.Hour
	// History is kept for this long.
	authCooldownRecordRetention = 90 * 24 * time.Hour
)

// AuthCooldown is the failure state of one client address in one flow.
type AuthCooldown struct {
	Id            int    `json:"id"`
	Flow          string `json:"flow" gorm:"type:varchar(16);not null;uniqueIndex:idx_auth_cooldown_flow_address,priority:1"`
	Address       string `json:"address" gorm:"type:varchar(64);not null;uniqueIndex:idx_auth_cooldown_flow_address,priority:2"`
	Failures      int    `json:"failures" gorm:"not null;default:0"`
	Strikes       int    `json:"strikes" gorm:"not null;default:0"`
	CooldownUntil int64  `json:"cooldown_until" gorm:"type:bigint;not null;default:0;index"`
	LastFailureAt int64  `json:"last_failure_at" gorm:"type:bigint;not null;default:0"`
}

// AuthCooldownRecord is one cooldown that was imposed.
type AuthCooldownRecord struct {
	Id         int    `json:"id"`
	Flow       string `json:"flow" gorm:"type:varchar(16);not null;index:idx_auth_cooldown_record_address,priority:2"`
	Address    string `json:"address" gorm:"type:varchar(64);not null;index:idx_auth_cooldown_record_address,priority:1"`
	Strike     int    `json:"strike" gorm:"not null;default:0"`
	Failures   int    `json:"failures" gorm:"not null;default:0"`
	StartedAt  int64  `json:"started_at" gorm:"type:bigint;not null;default:0;index"`
	EndsAt     int64  `json:"ends_at" gorm:"type:bigint;not null;default:0"`
	ReleasedAt int64  `json:"released_at" gorm:"type:bigint;not null;default:0"`
	ReleasedBy int    `json:"released_by" gorm:"not null;default:0"`
}

// AuthCooldownPolicy is the rule a failure is counted under.
type AuthCooldownPolicy struct {
	Threshold     int
	First, Repeat time.Duration
}

// AuthCooldownAddress is the key a client is counted under. An IPv6 client
// can use any address of its /64, so the whole prefix is one client. The
// loopback address is a single host and keeps its own name.
func AuthCooldownAddress(ip string) string {
	addr, err := netip.ParseAddr(strings.TrimSpace(ip))
	if err != nil {
		return ""
	}
	addr = addr.Unmap().WithZone("")
	if addr.Is4() || addr.IsLoopback() {
		return addr.String()
	}
	prefix, err := addr.Prefix(64)
	if err != nil {
		return ""
	}
	return prefix.String()
}

// AuthCooldownRemaining returns the seconds the client still has to wait.
func AuthCooldownRemaining(flow, ip string) (int64, error) {
	address := AuthCooldownAddress(ip)
	if address == "" {
		return 0, nil
	}
	now := common.GetTimestamp()
	var state AuthCooldown
	err := DB.Where("flow = ? AND address = ? AND cooldown_until > ?", flow, address, now).First(&state).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	return state.CooldownUntil - now, nil
}

// RecordAuthFailure counts one failure of the client and returns the seconds
// the client has to wait, 0 when it may try again. started is true when this
// failure completed a round and began the cooldown: the first round uses
// policy.First, every later one policy.Repeat.
func RecordAuthFailure(flow, ip string, policy AuthCooldownPolicy) (seconds int64, started bool, err error) {
	address := AuthCooldownAddress(ip)
	if address == "" || policy.Threshold < 1 {
		return 0, false, nil
	}
	// The row is created outside the transaction: a duplicate key would
	// abort a PostgreSQL transaction. It is looked up first, so that a known
	// address does not use up an ID on every failure.
	var known int64
	if err := DB.Model(&AuthCooldown{}).Where("flow = ? AND address = ?", flow, address).Count(&known).Error; err != nil {
		return 0, false, err
	}
	if known == 0 {
		if err := DB.Clauses(clause.OnConflict{DoNothing: true}).Create(&AuthCooldown{Flow: flow, Address: address}).Error; err != nil {
			return 0, false, err
		}
	}
	err = DB.Transaction(func(tx *gorm.DB) error {
		var state AuthCooldown
		if err := lockForUpdate(tx).Where("flow = ? AND address = ?", flow, address).First(&state).Error; err != nil {
			return err
		}
		now := common.GetTimestamp()
		if state.CooldownUntil > now {
			// A request that passed the check just before the cooldown began
			// gets the same answer as one that arrives during it.
			seconds = state.CooldownUntil - now
			return nil
		}
		if now-state.LastFailureAt > int64(authFailureWindow/time.Second) {
			state.Failures = 0
		}
		if now-max(state.CooldownUntil, state.LastFailureAt) > int64(authStrikeReset/time.Second) {
			state.Strikes = 0
		}
		state.Failures++
		state.LastFailureAt = now
		if state.Failures >= policy.Threshold {
			state.Strikes++
			length := policy.First
			if state.Strikes > 1 {
				length = policy.Repeat
			}
			seconds, started = int64(length/time.Second), true
			state.CooldownUntil = now + seconds
			record := AuthCooldownRecord{
				Flow: flow, Address: address, Strike: state.Strikes, Failures: state.Failures,
				StartedAt: now, EndsAt: state.CooldownUntil,
			}
			if err := tx.Create(&record).Error; err != nil {
				return err
			}
			state.Failures = 0
		}
		return tx.Save(&state).Error
	})
	if err != nil {
		return 0, false, err
	}
	return seconds, started, nil
}

// ReleaseAuthCooldown ends a running cooldown early and lets the client start
// again at the first cooldown length.
func ReleaseAuthCooldown(id int, adminID int) (*AuthCooldown, error) {
	var state AuthCooldown
	err := DB.Transaction(func(tx *gorm.DB) error {
		if err := lockForUpdate(tx).First(&state, id).Error; err != nil {
			return err
		}
		if now := common.GetTimestamp(); state.CooldownUntil > now {
			// The record of the cooldown that is running.
			if err := tx.Model(&AuthCooldownRecord{}).
				Where("flow = ? AND address = ? AND ends_at = ? AND released_at = 0", state.Flow, state.Address, state.CooldownUntil).
				Updates(map[string]any{"released_at": now, "released_by": adminID}).Error; err != nil {
				return err
			}
		}
		state.CooldownUntil, state.Failures, state.Strikes = 0, 0, 0
		return tx.Save(&state).Error
	})
	if err != nil {
		return nil, err
	}
	return &state, nil
}

// AuthCooldownQuery filters the admin lists. Flow and Address are optional.
// Address matches a prefix; a complete IPv6 address matches its /64, the key
// the client is counted under.
type AuthCooldownQuery struct {
	Flow, Address string
	Offset, Limit int
}

func (q AuthCooldownQuery) apply(tx *gorm.DB) *gorm.DB {
	if q.Flow != "" {
		tx = tx.Where("flow = ?", q.Flow)
	}
	address := strings.TrimSpace(q.Address)
	if key := AuthCooldownAddress(address); key != "" && key != address {
		tx = tx.Where("address = ?", key)
	} else if address != "" {
		escaped := strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(address)
		tx = tx.Where("address LIKE ? ESCAPE '!'", escaped+"%")
	}
	return tx
}

// ListActiveAuthCooldowns returns the clients that are being refused now.
func ListActiveAuthCooldowns(query AuthCooldownQuery) ([]AuthCooldown, int64, error) {
	var total int64
	var rows []AuthCooldown
	now := common.GetTimestamp()
	if err := query.apply(DB.Model(&AuthCooldown{})).Where("cooldown_until > ?", now).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	err := query.apply(DB).Where("cooldown_until > ?", now).
		Order("cooldown_until DESC, id DESC").Offset(query.Offset).Limit(query.Limit).Find(&rows).Error
	return rows, total, err
}

// ListAuthCooldownRecords returns the cooldown history, newest first.
func ListAuthCooldownRecords(query AuthCooldownQuery) ([]AuthCooldownRecord, int64, error) {
	var total int64
	var rows []AuthCooldownRecord
	if err := query.apply(DB.Model(&AuthCooldownRecord{})).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	err := query.apply(DB).Order("id DESC").Offset(query.Offset).Limit(query.Limit).Find(&rows).Error
	return rows, total, err
}

// DeleteStaleAuthCooldowns removes state that no longer affects a decision
// and history past its retention.
func DeleteStaleAuthCooldowns(now time.Time) error {
	idle := now.Add(-authStrikeReset).Unix()
	if err := DB.Where("cooldown_until < ? AND last_failure_at < ?", idle, idle).Delete(&AuthCooldown{}).Error; err != nil {
		return err
	}
	return DB.Where("started_at < ?", now.Add(-authCooldownRecordRetention).Unix()).Delete(&AuthCooldownRecord{}).Error
}
