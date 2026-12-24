package controller

import (
	"errors"
	"strconv"
	"strings"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
)

// GetAffiliateCommission returns the caller's commission level, ratio and totals.
func GetAffiliateCommission(c *gin.Context) {
	overview, err := service.GetAffiliateOverview(c.GetInt("id"))
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, overview)
}

// GetAffiliateTotals returns the site-wide figures of the commission board.
func GetAffiliateTotals(c *gin.Context) {
	totals, err := model.GetAffiliateTotals()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, totals)
}

// ListAffiliateInviters returns the inviter list of the commission board.
func ListAffiliateInviters(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	rows, total, err := service.ListAffiliateInviters(c.Query("keyword"), c.Query("sort"), pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

// ListAffiliateInvitees returns the accounts one inviter brought in.
func ListAffiliateInvitees(c *gin.Context) {
	inviterID, err := strconv.Atoi(c.Param("id"))
	if err != nil || inviterID <= 0 {
		common.ApiErrorT(c, "Invalid user ID")
		return
	}
	pageInfo := common.GetPageQuery(c)
	rows, total, err := model.ListAffiliateInvitees(inviterID, pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

// GetSubscriptionCommissions lists what the caller earned from the
// subscription orders of invited users. Their names are masked.
func GetSubscriptionCommissions(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	rows, total, err := model.ListOrderCommissions(c.GetInt("id"), "", pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	items := make([]gin.H, 0, len(rows))
	for _, row := range rows {
		name := []rune(row.InviteeName)
		items = append(items, gin.H{
			"id": row.Id, "invitee_name": string(name[:min(len(name), 2)]) + "***", "plan_title": row.PlanTitle, "plan_i18n": row.PlanI18n,
			"order_type": row.OrderType, "period": row.Period, "amount": row.Amount, "ratio": row.Ratio, "commission_quota": row.CommissionQuota, "created_at": row.CreatedAt,
		})
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(items)
	common.ApiSuccess(c, pageInfo)
}

// ListSubscriptionCommissions lists the order commissions of every inviter.
func ListSubscriptionCommissions(c *gin.Context) {
	pageInfo := common.GetPageQuery(c)
	rows, total, err := model.ListOrderCommissions(0, strings.TrimSpace(c.Query("keyword")), pageInfo.GetStartIdx(), pageInfo.GetPageSize())
	if err != nil {
		common.ApiError(c, err)
		return
	}
	pageInfo.SetTotal(int(total))
	pageInfo.SetItems(rows)
	common.ApiSuccess(c, pageInfo)
}

// clearRemovedAffiliateLevels takes inviters off the levels that the saved
// level list no longer has.
func clearRemovedAffiliateLevels(savedLevels string) error {
	var levels []operation_setting.AffiliateLevel
	if err := common.UnmarshalJsonStr(savedLevels, &levels); err != nil {
		return err
	}
	ids := make([]int, len(levels))
	for index, level := range levels {
		ids[index] = level.ID
	}
	return model.ClearRemovedAffiliateLevels(ids)
}

// attachAffiliateInfo adds the commission fields the admin user list shows.
func attachAffiliateInfo(users []*model.User) error {
	ids := make([]int, len(users))
	for index, user := range users {
		ids[index] = user.Id
	}
	infos, err := service.AffiliateInfoForUsers(ids)
	if err != nil {
		return err
	}
	for _, user := range users {
		info := infos[user.Id]
		user.Affiliate = &info
	}
	return nil
}

// UpdateUserAffiliate lets an admin set an inviter's level and own ratio.
func UpdateUserAffiliate(c *gin.Context) {
	userID, err := strconv.Atoi(c.Param("id"))
	if err != nil || userID <= 0 {
		common.ApiErrorT(c, "Invalid user ID")
		return
	}
	var request struct {
		LevelID     int  `json:"level_id"`
		LevelLocked bool `json:"level_locked"`
		// CustomRatio is a percentage; null removes the inviter's own ratio.
		CustomRatio *float64 `json:"custom_ratio"`
	}
	if err := common.DecodeJson(c.Request.Body, &request); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	target, err := model.GetUserById(userID, false)
	if errors.Is(err, gorm.ErrRecordNotFound) {
		common.ApiErrorT(c, "User does not exist")
		return
	}
	if err != nil {
		common.ApiError(c, err)
		return
	}
	if !canManageTargetRole(c.GetInt("role"), target.Role) {
		common.ApiErrorT(c, "No permission to update users of same or higher permission level")
		return
	}
	assignment := model.AffiliateAssignment{LevelId: request.LevelID, LevelLocked: request.LevelLocked}
	levelName := "-"
	if request.LevelID != 0 {
		levelName = ""
		for _, level := range operation_setting.GetAffiliateSetting().Levels {
			if level.ID == request.LevelID {
				levelName = level.Name
			}
		}
		if levelName == "" {
			common.ApiErrorT(c, "The inviter level does not exist")
			return
		}
	}
	if request.CustomRatio != nil {
		if !(*request.CustomRatio >= 0 && *request.CustomRatio <= 100) {
			common.ApiErrorT(c, "The commission ratio must be between 0 and 100")
			return
		}
		assignment.CustomRatio = true
		assignment.CustomRatioBp = operation_setting.AffiliateRatioBasisPoints(*request.CustomRatio)
	}
	if err := model.SetAffiliateAssignment(userID, assignment); err != nil {
		common.ApiError(c, err)
		return
	}
	// An unlocked level follows the thresholds again at once.
	if _, err := model.UpgradeAffiliateLevel(userID, service.AffiliatePolicy()); err != nil {
		common.SysLog(common.LogText("affiliate level upgrade of user %d failed: %v", userID, err))
	}
	ratio := "-"
	if request.CustomRatio != nil {
		ratio = strconv.FormatFloat(float64(assignment.CustomRatioBp)/100, 'f', -1, 64) + "%"
	}
	recordManageAuditFor(c, userID, "user.affiliate_update", map[string]any{
		"username": target.Username, "id": userID, "level": levelName,
		"level_locked": request.LevelLocked, "ratio": ratio,
	})
	infos, err := service.AffiliateInfoForUsers([]int{userID})
	if err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, infos[userID])
}
