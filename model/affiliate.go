package model

import (
	"errors"
	"math"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

const (
	AffiliateBasisConsumption = "consumption"
	AffiliateBasisInvites     = "invites"
	AffiliateBasisBoth        = "both"

	affiliateRatioScale = 10000
	// The most consumption one settlement pays for, far above what an account
	// can consume between two runs. It keeps the multiplication in range.
	affiliateMaxSettledQuota = 1 << 40
)

// AffiliateProfile is the commission state of one inviter.
type AffiliateProfile struct {
	UserId int `json:"user_id" gorm:"primaryKey;autoIncrement:false"`
	// LevelId refers to a level of the affiliate setting; 0 is no level.
	LevelId int `json:"level_id" gorm:"not null;default:0"`
	// LevelLocked keeps the level an admin chose from being upgraded.
	LevelLocked bool `json:"level_locked" gorm:"not null;default:false"`
	// CustomRatioBp, in hundredths of a percent, replaces the level and
	// default ratio when CustomRatio is set.
	CustomRatio   bool `json:"custom_ratio" gorm:"not null;default:false"`
	CustomRatioBp int  `json:"custom_ratio_bp" gorm:"not null;default:0"`
	// InviteeConsumed is the quota the invitees have consumed in total.
	InviteeConsumed int64 `json:"invitee_consumed" gorm:"type:bigint;not null;default:0"`
	CommissionTotal int64 `json:"commission_total" gorm:"type:bigint;not null;default:0"`
	UpdatedAt       int64 `json:"updated_at" gorm:"type:bigint;not null;default:0"`
}

// AffiliateInvitee records how much of one invitee's consumption has been
// counted for the inviter.
type AffiliateInvitee struct {
	InviteeId int `json:"invitee_id" gorm:"primaryKey;autoIncrement:false"`
	InviterId int `json:"inviter_id" gorm:"not null;index"`
	// SettledUsedQuota is the invitee's used quota at the last settlement.
	SettledUsedQuota int64 `json:"settled_used_quota" gorm:"type:bigint;not null;default:0"`
	// FreeAllowance is consumption still covered by the sign-up gift, which
	// earns no commission.
	FreeAllowance int64 `json:"free_allowance" gorm:"type:bigint;not null;default:0"`
	// Carry is the fraction of a quota unit left over by the last payment,
	// in 1/10000 of a unit.
	Carry      int   `json:"carry" gorm:"not null;default:0"`
	Commission int64 `json:"commission" gorm:"type:bigint;not null;default:0"`
	CreatedAt  int64 `json:"created_at" gorm:"type:bigint;not null;default:0"`
	UpdatedAt  int64 `json:"updated_at" gorm:"type:bigint;not null;default:0"`
}

// AffiliateUserInfo is the commission state of one inviter for display.
type AffiliateUserInfo struct {
	LevelID     int    `json:"level_id"`
	LevelName   string `json:"level_name"`
	LevelLocked bool   `json:"level_locked"`
	// CustomRatio is the inviter's own percentage; nil when the level or
	// default ratio applies.
	CustomRatio *float64 `json:"custom_ratio"`
	// Ratio is the percentage in force.
	Ratio           float64 `json:"ratio"`
	InviteeConsumed int64   `json:"invitee_consumed"`
	CommissionTotal int64   `json:"commission_total"`
	// InviteCount is the number of accounts the inviter brought in, the
	// figure the invitation threshold of a level is compared with.
	InviteCount int `json:"invite_count"`
}

// AffiliateLevelRule is one level as the settlement uses it.
type AffiliateLevelRule struct {
	ID          int
	RatioBp     int
	MinConsumed int64
	MinInvites  int
}

// AffiliatePolicy is the commission rule in force for one settlement run.
type AffiliatePolicy struct {
	// Pay is false while the commission is switched off: consumption is
	// still counted, so that it is not paid when the commission returns.
	Pay         bool
	DefaultBp   int
	AutoUpgrade bool
	Basis       string
	// Levels are ordered lowest first.
	Levels []AffiliateLevelRule
}

func (p AffiliatePolicy) rank(levelID int) int {
	for index, level := range p.Levels {
		if level.ID == levelID {
			return index + 1
		}
	}
	return 0
}

// RatioBp is the ratio an inviter earns, in hundredths of a percent: the
// inviter's own ratio, else the level's, else the default.
func (p AffiliatePolicy) RatioBp(profile AffiliateProfile) int {
	ratio := p.DefaultBp
	if profile.CustomRatio {
		ratio = profile.CustomRatioBp
	} else if rank := p.rank(profile.LevelId); rank > 0 {
		ratio = p.Levels[rank-1].RatioBp
	}
	return min(max(ratio, 0), affiliateRatioScale)
}

// QualifiedLevel is the highest level whose thresholds are met, or 0.
func (p AffiliatePolicy) QualifiedLevel(consumed int64, invites int) int {
	qualified := 0
	for _, level := range p.Levels {
		byConsumption, byInvites := consumed >= level.MinConsumed, invites >= level.MinInvites
		met := byConsumption && byInvites
		switch p.Basis {
		case AffiliateBasisConsumption:
			met = byConsumption
		case AffiliateBasisInvites:
			met = byInvites
		}
		if met {
			qualified = level.ID
		}
	}
	return qualified
}

// InvitedUser is an account that was invited by another one.
type InvitedUser struct {
	Id        int
	InviterId int
	UsedQuota int
}

// ListInvitedUsers returns invited accounts with an ID above afterID, by ID.
// UsedQuota is what they consumed from the balance.
func ListInvitedUsers(afterID, limit int) ([]InvitedUser, error) {
	var users []InvitedUser
	err := DB.Model(&User{}).Select("id", "inviter_id", "used_quota").
		Where("inviter_id > 0 AND id > ?", afterID).Order("id").Limit(limit).Find(&users).Error
	if err != nil {
		return nil, err
	}
	ids := make([]int, len(users))
	for index, user := range users {
		ids[index] = user.Id
	}
	subscription, err := subscriptionConsumption(DB, ids)
	if err != nil {
		return nil, err
	}
	for index := range users {
		users[index].UsedQuota = int(max(int64(users[index].UsedQuota)-subscription[users[index].Id], 0))
	}
	return users, nil
}

// subscriptionConsumption returns what the users consumed from subscriptions.
// It earns no consumption commission: the subscription order already did.
func subscriptionConsumption(tx *gorm.DB, userIDs []int) (map[int]int64, error) {
	var rows []struct {
		UserId int
		Used   int64
	}
	if len(userIDs) > 0 {
		if err := tx.Model(&UserSubscription{}).Select("user_id, SUM(lifetime_used) AS used").
			Where("user_id IN ?", userIDs).Group("user_id").Scan(&rows).Error; err != nil {
			return nil, err
		}
	}
	used := make(map[int]int64, len(rows))
	for _, row := range rows {
		used[row.UserId] = row.Used
	}
	return used, nil
}

// GetAffiliateInvitees returns the settlement state of the given invitees.
func GetAffiliateInvitees(inviteeIDs []int) (map[int]AffiliateInvitee, error) {
	var rows []AffiliateInvitee
	if len(inviteeIDs) > 0 {
		if err := DB.Where("invitee_id IN ?", inviteeIDs).Find(&rows).Error; err != nil {
			return nil, err
		}
	}
	states := make(map[int]AffiliateInvitee, len(rows))
	for _, row := range rows {
		states[row.InviteeId] = row
	}
	return states, nil
}

// HasAffiliateInvitees reports whether any consumption is being tracked.
func HasAffiliateInvitees() bool {
	var row AffiliateInvitee
	return DB.Select("invitee_id").Limit(1).Find(&row).RowsAffected > 0
}

func ensureAffiliateProfile(tx *gorm.DB, userID int) error {
	return tx.Clauses(clause.OnConflict{DoNothing: true}).Create(&AffiliateProfile{UserId: userID}).Error
}

// GetAffiliateProfiles returns the profiles of the given inviters. An inviter
// without one has the zero profile.
func GetAffiliateProfiles(userIDs []int) (map[int]AffiliateProfile, error) {
	var rows []AffiliateProfile
	if len(userIDs) > 0 {
		if err := DB.Where("user_id IN ?", userIDs).Find(&rows).Error; err != nil {
			return nil, err
		}
	}
	profiles := make(map[int]AffiliateProfile, len(rows))
	for _, row := range rows {
		profiles[row.UserId] = row
	}
	return profiles, nil
}

// StartAffiliateTracking begins counting an invitee. What the invitee has
// consumed so far counts toward the inviter's level and is never paid.
// freeQuota is the sign-up gift: consumption it covers earns no commission.
// It reports whether tracking started with this call.
func StartAffiliateTracking(invitee InvitedUser, freeQuota int64) (bool, error) {
	started := false
	err := DB.Transaction(func(tx *gorm.DB) error {
		var existing int64
		if err := tx.Model(&AffiliateInvitee{}).Where("invitee_id = ?", invitee.Id).Count(&existing).Error; err != nil || existing > 0 {
			return err
		}
		used := max(int64(invitee.UsedQuota), 0)
		now := common.GetTimestamp()
		// A concurrent insert of the same invitee fails on the primary key
		// and rolls this transaction back, so the consumption is added once.
		if err := tx.Create(&AffiliateInvitee{
			InviteeId: invitee.Id, InviterId: invitee.InviterId, SettledUsedQuota: used,
			FreeAllowance: max(freeQuota-used, 0), CreatedAt: now, UpdatedAt: now,
		}).Error; err != nil {
			return err
		}
		started = true
		if err := ensureAffiliateProfile(tx, invitee.InviterId); err != nil {
			return err
		}
		return tx.Model(&AffiliateProfile{}).Where("user_id = ?", invitee.InviterId).
			Updates(map[string]any{"invitee_consumed": gorm.Expr("invitee_consumed + ?", used), "updated_at": now}).Error
	})
	return started, err
}

// AffiliateSettlement is what one settlement counted and paid.
type AffiliateSettlement struct {
	Consumed   int64
	Commission int64
	// Deferred is set when the inviter's commission balance cannot hold the
	// payment. Nothing is counted then; a later run settles it.
	Deferred bool
}

// SettleAffiliateInvitee counts what the invitee consumed since the last
// settlement and, when the policy pays, credits the inviter's commission
// balance. The amounts are read again under the row lock, so two runs cannot
// pay the same consumption. A refund lowers the invitee's used quota; the
// consumption that follows is not paid until it passes the earlier mark.
func SettleAffiliateInvitee(inviteeID int, policy AffiliatePolicy) (AffiliateSettlement, error) {
	var settled AffiliateSettlement
	err := DB.Transaction(func(tx *gorm.DB) error {
		var row AffiliateInvitee
		if err := lockForUpdate(tx).First(&row, "invitee_id = ?", inviteeID).Error; err != nil {
			return err
		}
		var invitee User
		if err := tx.Select("id", "used_quota").First(&invitee, inviteeID).Error; err != nil {
			return err
		}
		subscription, err := subscriptionConsumption(tx, []int{inviteeID})
		if err != nil {
			return err
		}
		delta := int64(invitee.UsedQuota) - subscription[inviteeID] - row.SettledUsedQuota
		if delta <= 0 {
			return nil
		}
		var profile AffiliateProfile
		if err := lockForUpdate(tx).First(&profile, "user_id = ?", row.InviterId).Error; err != nil {
			return err
		}
		free := min(delta, row.FreeAllowance)
		commission, carry := int64(0), int64(row.Carry)
		if policy.Pay {
			var inviter User
			err := lockForUpdate(tx).Select("id", "status", "aff_quota", "aff_history").First(&inviter, row.InviterId).Error
			if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
				return err
			}
			// A deleted or disabled inviter earns nothing.
			if err == nil && inviter.Status == common.UserStatusEnabled {
				raw := min(delta-free, affiliateMaxSettledQuota)*int64(policy.RatioBp(profile)) + carry
				commission, carry = raw/affiliateRatioScale, raw%affiliateRatioScale
			}
			if commission > 0 {
				// The commission balance has the bound of the wallet it is
				// transferred to. commission is at most affiliateMaxSettledQuota.
				if int64(inviter.AffQuota) > common.MaxWalletQuota-commission {
					settled.Deferred = true
					return nil
				}
				if err := tx.Model(&User{}).Where("id = ?", inviter.Id).Updates(map[string]any{
					"aff_quota":   gorm.Expr("aff_quota + ?", commission),
					"aff_history": min(int64(inviter.AffHistoryQuota)+commission, common.MaxWalletQuota),
				}).Error; err != nil {
					return err
				}
			}
		}
		now := common.GetTimestamp()
		if err := tx.Model(&AffiliateInvitee{}).Where("invitee_id = ?", inviteeID).Updates(map[string]any{
			"settled_used_quota": row.SettledUsedQuota + delta,
			"free_allowance":     row.FreeAllowance - free,
			"carry":              carry,
			"commission":         row.Commission + commission,
			"updated_at":         now,
		}).Error; err != nil {
			return err
		}
		if err := tx.Model(&AffiliateProfile{}).Where("user_id = ?", row.InviterId).Updates(map[string]any{
			"invitee_consumed": profile.InviteeConsumed + delta,
			"commission_total": profile.CommissionTotal + commission,
			"updated_at":       now,
		}).Error; err != nil {
			return err
		}
		settled.Consumed, settled.Commission = delta, commission
		return nil
	})
	if err != nil {
		return AffiliateSettlement{}, err
	}
	return settled, nil
}

// UpgradeAffiliateLevel raises the inviter to the highest level whose
// thresholds are met. It never lowers a level and leaves a locked one alone.
// It returns the level the inviter holds afterwards.
func UpgradeAffiliateLevel(userID int, policy AffiliatePolicy) (int, error) {
	levelID := 0
	// An account that has invited nobody has no profile and gets one only
	// when it reaches a level. The decision is first made without a lock: a
	// locking read of a missing row takes a gap lock on MySQL, and two
	// accounts that then insert their first profile deadlock.
	var current AffiliateProfile
	if err := DB.Where("user_id = ?", userID).Limit(1).Find(&current).Error; err != nil {
		return 0, err
	}
	levelID = current.LevelId
	if !policy.AutoUpgrade || current.LevelLocked {
		return levelID, nil
	}
	invites, err := countAffiliateInvites(DB, userID)
	if err != nil {
		return levelID, err
	}
	if policy.rank(policy.QualifiedLevel(current.InviteeConsumed, invites)) <= policy.rank(current.LevelId) {
		return levelID, nil
	}
	if err := ensureAffiliateProfile(DB, userID); err != nil {
		return levelID, err
	}
	err = DB.Transaction(func(tx *gorm.DB) error {
		// Decided again under the lock: an admin may have set or locked the
		// level meanwhile.
		var profile AffiliateProfile
		if err := lockForUpdate(tx).First(&profile, "user_id = ?", userID).Error; err != nil {
			return err
		}
		levelID = profile.LevelId
		if profile.LevelLocked {
			return nil
		}
		qualified := policy.QualifiedLevel(profile.InviteeConsumed, invites)
		if policy.rank(qualified) <= policy.rank(profile.LevelId) {
			return nil
		}
		levelID = qualified
		return tx.Model(&AffiliateProfile{}).Where("user_id = ?", userID).
			Updates(map[string]any{"level_id": qualified, "updated_at": common.GetTimestamp()}).Error
	})
	return levelID, err
}

// countAffiliateInvites counts the accounts the user invited. users.aff_count
// is not used: it only counts invitations that paid the fixed inviter reward,
// and stays at zero on a site that pays commission instead.
func countAffiliateInvites(tx *gorm.DB, userID int) (int, error) {
	var count int64
	err := tx.Model(&User{}).Where("inviter_id = ?", userID).Count(&count).Error
	return int(min(count, math.MaxInt32)), err
}

// CountAffiliateInvitesOf returns the number of accounts each of the given
// users invited. A user who invited nobody is not in the result.
func CountAffiliateInvitesOf(userIDs []int) (map[int]int, error) {
	var rows []struct {
		InviterId int
		Invites   int64
	}
	if len(userIDs) > 0 {
		if err := DB.Model(&User{}).Select("inviter_id, COUNT(*) AS invites").
			Where("inviter_id IN ?", userIDs).Group("inviter_id").Find(&rows).Error; err != nil {
			return nil, err
		}
	}
	counts := make(map[int]int, len(rows))
	for _, row := range rows {
		counts[row.InviterId] = int(min(row.Invites, math.MaxInt32))
	}
	return counts, nil
}

// ClearRemovedAffiliateLevels takes inviters off the levels that are not in
// levelIDs, and unlocks them: they earn the default ratio and can be upgraded
// again. Without it a level added later under a reused ID would inherit the
// inviters of the removed one.
func ClearRemovedAffiliateLevels(levelIDs []int) error {
	tx := DB.Model(&AffiliateProfile{}).Where("level_id <> 0")
	if len(levelIDs) > 0 {
		tx = tx.Where("level_id NOT IN ?", levelIDs)
	}
	return tx.Updates(map[string]any{"level_id": 0, "level_locked": false, "updated_at": common.GetTimestamp()}).Error
}

// AffiliateAssignment is what an admin sets for one inviter.
type AffiliateAssignment struct {
	LevelId       int
	LevelLocked   bool
	CustomRatio   bool
	CustomRatioBp int
}

// SetAffiliateAssignment stores the level and ratio an admin chose.
func SetAffiliateAssignment(userID int, assignment AffiliateAssignment) error {
	return DB.Transaction(func(tx *gorm.DB) error {
		if err := ensureAffiliateProfile(tx, userID); err != nil {
			return err
		}
		return tx.Model(&AffiliateProfile{}).Where("user_id = ?", userID).Updates(map[string]any{
			"level_id":        assignment.LevelId,
			"level_locked":    assignment.LevelLocked,
			"custom_ratio":    assignment.CustomRatio,
			"custom_ratio_bp": assignment.CustomRatioBp,
			"updated_at":      common.GetTimestamp(),
		}).Error
	})
}

// The orders the inviter list offers, each highest first.
const (
	AffiliateSortCommission = "commission"
	AffiliateSortConsumed   = "consumed"
	AffiliateSortInvites    = "invites"
)

// AffiliateInviter is one account in the inviter list of the commission board.
type AffiliateInviter struct {
	Id          int    `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	Status      int    `json:"status"`
	// AffQuota is the invitation reward balance the account has not moved
	// to its wallet yet. It holds sign-up rewards as well as commission.
	AffQuota  int               `json:"aff_quota"`
	Affiliate AffiliateUserInfo `json:"affiliate" gorm:"-"`
}

// ListAffiliateInviters returns a page of the accounts that invited someone,
// hold a level or a ratio of their own, or have earned commission, and how
// many such accounts there are. keyword matches the user ID, or a part of the
// username or display name. sort is one of the AffiliateSort names; any other
// value sorts by the commission earned.
func ListAffiliateInviters(keyword, sort string, offset, limit int) ([]AffiliateInviter, int64, error) {
	invited := DB.Model(&User{}).Select("inviter_id, COUNT(*) AS invites").Where("inviter_id > 0").Group("inviter_id")
	tx := DB.Model(&User{}).
		Joins("LEFT JOIN (?) AS invited ON invited.inviter_id = users.id", invited).
		Joins("LEFT JOIN affiliate_profiles ON affiliate_profiles.user_id = users.id").
		Where("(invited.inviter_id IS NOT NULL OR affiliate_profiles.level_id <> 0 OR affiliate_profiles.custom_ratio = ? OR affiliate_profiles.commission_total > 0)", true)
	if keyword = strings.TrimSpace(keyword); keyword != "" {
		pattern := "%" + strings.NewReplacer("!", "!!", "%", "!%", "_", "!_").Replace(keyword) + "%"
		if id, err := strconv.Atoi(keyword); err == nil {
			tx = tx.Where("(users.id = ? OR users.username LIKE ? ESCAPE '!' OR users.display_name LIKE ? ESCAPE '!')", id, pattern, pattern)
		} else {
			tx = tx.Where("(users.username LIKE ? ESCAPE '!' OR users.display_name LIKE ? ESCAPE '!')", pattern, pattern)
		}
	}
	// Each query below starts from its own copy of the conditions.
	tx = tx.Session(&gorm.Session{})
	var total int64
	if err := tx.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	order := "COALESCE(affiliate_profiles.commission_total, 0) DESC"
	switch sort {
	case AffiliateSortConsumed:
		order = "COALESCE(affiliate_profiles.invitee_consumed, 0) DESC"
	case AffiliateSortInvites:
		order = "COALESCE(invited.invites, 0) DESC"
	}
	var rows []AffiliateInviter
	err := tx.Select("users.id, users.username, users.display_name, users.status, users.aff_quota").
		Order(order).Order("users.id").Offset(offset).Limit(limit).Find(&rows).Error
	return rows, total, err
}

// AffiliateTotals are the commission figures of the whole site.
type AffiliateTotals struct {
	// Inviters is the number of accounts that invited at least one account.
	// Like the list, it leaves out inviters whose own account was deleted,
	// and Invitees leaves out the accounts they invited.
	Inviters int64 `json:"inviters"`
	Invitees int64 `json:"invitees"`
	// InviteeConsumed is the invitee consumption counted so far.
	InviteeConsumed int64 `json:"invitee_consumed"`
	CommissionTotal int64 `json:"commission_total"`
}

// GetAffiliateTotals adds up the invitations and the commission paid.
func GetAffiliateTotals() (AffiliateTotals, error) {
	var totals AffiliateTotals
	if err := DB.Model(&User{}).Where("inviter_id IN (?)", DB.Model(&User{}).Select("id")).
		Select("COUNT(DISTINCT inviter_id) AS inviters, COUNT(*) AS invitees").Scan(&totals).Error; err != nil {
		return totals, err
	}
	// Scan clears the fields a query does not return, so the sums are read
	// into a value of their own.
	var sums AffiliateTotals
	err := DB.Model(&AffiliateProfile{}).
		Select("COALESCE(SUM(invitee_consumed), 0) AS invitee_consumed, COALESCE(SUM(commission_total), 0) AS commission_total").
		Scan(&sums).Error
	totals.InviteeConsumed, totals.CommissionTotal = sums.InviteeConsumed, sums.CommissionTotal
	return totals, err
}

// AffiliateInviteeDetail is one invited account as the inviter's detail list
// shows it.
type AffiliateInviteeDetail struct {
	Id          int    `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"display_name"`
	Status      int    `json:"status"`
	UsedQuota   int    `json:"used_quota"`
	CreatedAt   int64  `json:"created_at"`
	// Tracked is false until a settlement run has started counting the
	// account, which happens only while the commission is switched on.
	Tracked bool `json:"tracked" gorm:"-"`
	// Commission is what the account has earned its inviter so far.
	Commission int64 `json:"commission" gorm:"-"`
	// SettledAt is the time of the last settlement that counted consumption.
	SettledAt int64 `json:"settled_at" gorm:"-"`
}

// ListAffiliateInvitees returns a page of the accounts the inviter brought
// in, the ones that consumed most first, and how many there are.
func ListAffiliateInvitees(inviterID, offset, limit int) ([]AffiliateInviteeDetail, int64, error) {
	var total int64
	if err := DB.Model(&User{}).Where("inviter_id = ?", inviterID).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	var rows []AffiliateInviteeDetail
	if err := DB.Model(&User{}).Select("id", "username", "display_name", "status", "used_quota", "created_at").
		Where("inviter_id = ?", inviterID).Order("used_quota DESC, id DESC").Offset(offset).Limit(limit).Find(&rows).Error; err != nil {
		return nil, 0, err
	}
	ids := make([]int, len(rows))
	for index, row := range rows {
		ids[index] = row.Id
	}
	states, err := GetAffiliateInvitees(ids)
	if err != nil {
		return nil, 0, err
	}
	for index := range rows {
		// A state under another inviter is left over from before the
		// account's inviter was changed.
		state, tracked := states[rows[index].Id]
		if !tracked || state.InviterId != inviterID {
			continue
		}
		rows[index].Tracked, rows[index].Commission, rows[index].SettledAt = true, state.Commission, state.UpdatedAt
	}
	return rows, total, nil
}
