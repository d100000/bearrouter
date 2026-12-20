package service

import (
	"context"
	"maps"
	"slices"
	"strings"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/logger"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

const (
	affiliateSettlementInterval = 5 * time.Minute
	affiliateSettlementBatch    = 500
)

// AffiliateCommissionEnabled reports whether inviters are being paid. Like
// the invitation gifts, the commission needs the compliance confirmation.
func AffiliateCommissionEnabled() bool {
	return operation_setting.GetAffiliateSetting().CommissionEnabled && operation_setting.IsPaymentComplianceConfirmed()
}

// AffiliatePolicy is the commission rule the current settings describe.
func AffiliatePolicy() model.AffiliatePolicy {
	setting := operation_setting.GetAffiliateSetting()
	policy := model.AffiliatePolicy{
		Pay:         AffiliateCommissionEnabled(),
		DefaultBp:   operation_setting.AffiliateRatioBasisPoints(setting.DefaultRatio),
		AutoUpgrade: setting.AutoUpgradeEnabled,
		Basis:       setting.UpgradeBasis,
	}
	for _, level := range setting.Levels {
		if level.ID <= 0 {
			continue
		}
		policy.Levels = append(policy.Levels, model.AffiliateLevelRule{
			ID:          level.ID,
			RatioBp:     operation_setting.AffiliateRatioBasisPoints(level.Ratio),
			MinConsumed: max(level.MinConsumed, 0),
			MinInvites:  max(level.MinInvites, 0),
		})
	}
	return policy
}

// AffiliateSettlementSummary is the result of one settlement run.
type AffiliateSettlementSummary struct {
	Started    int   `json:"started"`
	Settled    int   `json:"settled"`
	Deferred   int   `json:"deferred"`
	Failed     int   `json:"failed"`
	Consumed   int64 `json:"consumed"`
	Commission int64 `json:"commission"`
	Upgraded   int   `json:"upgraded"`
}

// RunAffiliateSettlement counts what every invited account consumed since the
// last run and pays the inviters. Consumption from before the commission was
// switched on, and from any time it was off, is counted but not paid.
func RunAffiliateSettlement(ctx context.Context) (AffiliateSettlementSummary, error) {
	var summary AffiliateSettlementSummary
	policy := AffiliatePolicy()
	// The sign-up gift is consumed first and earns nothing.
	gift := int64(max(common.QuotaForNewUser, 0)) + int64(max(common.QuotaForInvitee, 0))
	touched := map[int]struct{}{}
	for cursor := 0; ; {
		if err := ctx.Err(); err != nil {
			return summary, err
		}
		users, err := model.ListInvitedUsers(cursor, affiliateSettlementBatch)
		if err != nil {
			return summary, err
		}
		if len(users) == 0 {
			break
		}
		cursor = users[len(users)-1].Id
		ids := make([]int, len(users))
		for index, user := range users {
			ids[index] = user.Id
		}
		states, err := model.GetAffiliateInvitees(ids)
		if err != nil {
			return summary, err
		}
		for _, user := range users {
			if user.InviterId == user.Id {
				continue
			}
			state, tracked := states[user.Id]
			switch {
			case !tracked && policy.Pay:
				started, err := model.StartAffiliateTracking(user, gift)
				if err != nil {
					summary.Failed++
					logger.LogWarn(ctx, common.LogText("affiliate tracking of user %d failed: %v", user.Id, err))
					continue
				}
				if started {
					summary.Started++
					touched[user.InviterId] = struct{}{}
				}
			case tracked && int64(user.UsedQuota) > state.SettledUsedQuota:
				settled, err := model.SettleAffiliateInvitee(user.Id, policy)
				if err != nil {
					summary.Failed++
					logger.LogWarn(ctx, common.LogText("affiliate settlement of user %d failed: %v", user.Id, err))
					continue
				}
				if settled.Deferred {
					summary.Deferred++
					continue
				}
				if settled.Consumed > 0 {
					summary.Settled++
					summary.Consumed += settled.Consumed
					summary.Commission += settled.Commission
					touched[state.InviterId] = struct{}{}
				}
			}
		}
	}
	if policy.AutoUpgrade {
		profiles, err := model.GetAffiliateProfiles(slices.Collect(maps.Keys(touched)))
		if err != nil {
			return summary, err
		}
		for inviterID := range touched {
			level, err := model.UpgradeAffiliateLevel(inviterID, policy)
			if err != nil {
				logger.LogWarn(ctx, common.LogText("affiliate level upgrade of user %d failed: %v", inviterID, err))
				continue
			}
			if level != profiles[inviterID].LevelId {
				summary.Upgraded++
			}
		}
	}
	return summary, nil
}

// AffiliateLevelView is a level as the console shows it.
type AffiliateLevelView struct {
	ID          int     `json:"id"`
	Name        string  `json:"name"`
	Ratio       float64 `json:"ratio"`
	MinConsumed int64   `json:"min_consumed"`
	MinInvites  int     `json:"min_invites"`
}

func affiliateUserInfo(profile model.AffiliateProfile, policy model.AffiliatePolicy, names map[int]string) model.AffiliateUserInfo {
	info := model.AffiliateUserInfo{
		LevelID:         profile.LevelId,
		LevelName:       names[profile.LevelId],
		LevelLocked:     profile.LevelLocked,
		Ratio:           float64(policy.RatioBp(profile)) / 100,
		InviteeConsumed: profile.InviteeConsumed,
		CommissionTotal: profile.CommissionTotal,
	}
	if info.LevelName == "" {
		// The level was removed from the settings.
		info.LevelID = 0
	}
	if profile.CustomRatio {
		ratio := float64(profile.CustomRatioBp) / 100
		info.CustomRatio = &ratio
	}
	return info
}

func affiliateLevelNames() map[int]string {
	names := map[int]string{}
	for _, level := range operation_setting.GetAffiliateSetting().Levels {
		names[level.ID] = strings.TrimSpace(level.Name)
	}
	return names
}

// AffiliateInfoForUsers returns the commission state of the given accounts.
func AffiliateInfoForUsers(userIDs []int) (map[int]model.AffiliateUserInfo, error) {
	profiles, err := model.GetAffiliateProfiles(userIDs)
	if err != nil {
		return nil, err
	}
	invites, err := model.CountAffiliateInvitesOf(userIDs)
	if err != nil {
		return nil, err
	}
	policy, names := AffiliatePolicy(), affiliateLevelNames()
	infos := make(map[int]model.AffiliateUserInfo, len(userIDs))
	for _, id := range userIDs {
		info := affiliateUserInfo(profiles[id], policy, names)
		info.InviteCount = invites[id]
		infos[id] = info
	}
	return infos, nil
}

// ListAffiliateInviters returns a page of the commission board's inviter list
// with each account's level, ratio and totals, and the number of inviters.
func ListAffiliateInviters(keyword, sort string, offset, limit int) ([]model.AffiliateInviter, int64, error) {
	rows, total, err := model.ListAffiliateInviters(keyword, sort, offset, limit)
	if err != nil {
		return nil, 0, err
	}
	ids := make([]int, len(rows))
	for index, row := range rows {
		ids[index] = row.Id
	}
	infos, err := AffiliateInfoForUsers(ids)
	if err != nil {
		return nil, 0, err
	}
	for index := range rows {
		rows[index].Affiliate = infos[rows[index].Id]
	}
	return rows, total, nil
}

// AffiliateOverview is what an inviter sees about their own commission.
type AffiliateOverview struct {
	Enabled     bool   `json:"enabled"`
	AutoUpgrade bool   `json:"auto_upgrade"`
	Basis       string `json:"basis"`
	// DefaultRatio is the percentage for an inviter without a level.
	DefaultRatio float64              `json:"default_ratio"`
	Levels       []AffiliateLevelView `json:"levels"`
	model.AffiliateUserInfo
}

// GetAffiliateOverview returns the inviter's level, ratio and totals. It
// first applies an upgrade the inviter has earned, so that a level reached by
// new invitations shows at once.
func GetAffiliateOverview(userID int) (AffiliateOverview, error) {
	setting := operation_setting.GetAffiliateSetting()
	policy := AffiliatePolicy()
	overview := AffiliateOverview{
		Enabled:      policy.Pay,
		AutoUpgrade:  setting.AutoUpgradeEnabled,
		Basis:        setting.UpgradeBasis,
		DefaultRatio: float64(policy.DefaultBp) / 100,
		Levels:       []AffiliateLevelView{},
	}
	for _, level := range setting.Levels {
		overview.Levels = append(overview.Levels, AffiliateLevelView(level))
	}
	if policy.Pay && policy.AutoUpgrade {
		if _, err := model.UpgradeAffiliateLevel(userID, policy); err != nil {
			return overview, err
		}
	}
	infos, err := AffiliateInfoForUsers([]int{userID})
	if err != nil {
		return overview, err
	}
	overview.AffiliateUserInfo = infos[userID]
	return overview, nil
}

type affiliateCommissionHandler struct{}

func init() { RegisterSystemTaskHandler(affiliateCommissionHandler{}) }

func (affiliateCommissionHandler) Type() string { return model.SystemTaskTypeAffiliateCommission }

// While the commission is off the task keeps running for accounts that are
// already tracked, so that what they consume meanwhile is not paid later.
func (affiliateCommissionHandler) Enabled() bool {
	return AffiliateCommissionEnabled() || model.HasAffiliateInvitees()
}

func (affiliateCommissionHandler) Interval() time.Duration { return affiliateSettlementInterval }

func (affiliateCommissionHandler) NewPayload() any { return nil }

func (affiliateCommissionHandler) Run(ctx context.Context, task *model.SystemTask, runnerID string) {
	summary, err := RunAffiliateSettlement(ctx)
	status, message := model.SystemTaskStatusSucceeded, ""
	if err != nil {
		status, message = model.SystemTaskStatusFailed, err.Error()
	}
	if err := model.FinishSystemTask(task.TaskID, runnerID, status, summary, message); err != nil {
		common.SysLog(common.LogText("system task %s failed to persist result: %v", task.TaskID, err))
	}
}
