package model

import (
	"errors"
	"slices"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/QuantumNous/new-api/setting/ratio_setting"
	"gorm.io/gorm"
)

// PeriodPrice is the price of one billing period.
type PeriodPrice = operation_setting.PeriodPrice

// UserVip is the VIP membership of a user. It is independent of the
// subscription and only affects what the balance is charged.
type UserVip struct {
	UserId    int     `json:"user_id" gorm:"primaryKey;autoIncrement:false"`
	StartTime int64   `json:"start_time" gorm:"type:bigint;not null;default:0"`
	EndTime   int64   `json:"end_time" gorm:"type:bigint;not null;default:0;index"`
	Period    string  `json:"period" gorm:"type:varchar(16);not null;default:''"`
	PaidTotal float64 `json:"paid_total" gorm:"not null;default:0"`
	UpdatedAt int64   `json:"updated_at" gorm:"bigint"`
}

// UserModelRatio is the factor of one user's balance charges for one model.
// It replaces the VIP discount and never affects subscription quota.
type UserModelRatio struct {
	Id     int     `json:"-"`
	UserId int     `json:"-" gorm:"uniqueIndex:idx_user_model_ratio,priority:1"`
	Model  string  `json:"model" gorm:"type:varchar(191);uniqueIndex:idx_user_model_ratio,priority:2"`
	Ratio  float64 `json:"ratio" gorm:"not null;default:1"`
}

// GetUserVip returns the membership of a user; one who never had it gets an
// empty row.
func GetUserVip(userId int) (*UserVip, error) {
	return getUserVipTx(DB, userId)
}

func getUserVipTx(tx *gorm.DB, userId int) (*UserVip, error) {
	vip := &UserVip{}
	err := tx.Where("user_id = ?", userId).First(vip).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return &UserVip{UserId: userId}, nil
	}
	return vip, err
}

func (v *UserVip) Active(now int64) bool { return v != nil && v.EndTime > now }

func (v *UserVip) extend(tx *gorm.DB, end int64, period string, paid float64, now int64) error {
	if !v.Active(now) {
		v.StartTime = now
	}
	v.EndTime, v.UpdatedAt = end, now
	if period != "" {
		v.Period = period
	}
	v.PaidTotal = money(v.PaidTotal).Add(money(paid)).InexactFloat64()
	return tx.Save(v).Error
}

// GrantVip gives a user free days of membership.
func GrantVip(userId, days int) error {
	return DB.Transaction(func(tx *gorm.DB) error {
		var user User
		if err := lockForUpdate(tx).Select("id").Where("id = ?", userId).First(&user).Error; err != nil {
			return err
		}
		vip, err := getUserVipTx(tx, userId)
		if err != nil {
			return err
		}
		now := common.GetTimestamp()
		return vip.extend(tx, max(vip.EndTime, now)+int64(days)*24*60*60, "", 0, now)
	})
}

// StopVip ends a membership now.
func StopVip(userId int) error {
	now := common.GetTimestamp()
	return DB.Model(&UserVip{}).Where("user_id = ? AND end_time > ?", userId, now).
		Updates(map[string]any{"end_time": now, "updated_at": now}).Error
}

// UserVipRow is a member in the administrator's list.
type UserVipRow struct {
	UserVip
	Username string `json:"username"`
	Email    string `json:"email"`
	Active   bool   `json:"active" gorm:"-"`
	// WalletQuota30d is what the member spent from the balance in 30 days.
	WalletQuota30d int64 `json:"wallet_quota_30d" gorm:"-"`
}

// ListUserVips returns the members, the latest expiry first.
func ListUserVips(keyword, status string, offset, limit int) ([]UserVipRow, int64, error) {
	now := common.GetTimestamp()
	query := DB.Table("user_vips").Joins("JOIN users ON users.id = user_vips.user_id").Where("users.deleted_at IS NULL")
	if keyword != "" {
		query = whereUserKeyword(query, keyword)
	}
	switch status {
	case "active":
		query = query.Where("user_vips.end_time > ?", now)
	case "expired":
		query = query.Where("user_vips.end_time <= ?", now)
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	rows := []UserVipRow{}
	if err := query.Select("user_vips.*, users.username, users.email").
		Order("user_vips.end_time desc, user_vips.user_id desc").Offset(offset).Limit(limit).Scan(&rows).Error; err != nil {
		return nil, 0, err
	}
	ids := make([]int, len(rows))
	for index, row := range rows {
		ids[index] = row.UserId
	}
	spent, err := VipWalletQuotaSince(ids, UsageDay(UsageDayStart(now, 29)))
	if err != nil {
		return nil, 0, err
	}
	for index := range rows {
		rows[index].Active = rows[index].EndTime > now
		rows[index].WalletQuota30d = spent[rows[index].UserId]
	}
	return rows, total, nil
}

// GetUserModelRatios lists the ratios of a user.
func GetUserModelRatios(userId int) ([]UserModelRatio, error) {
	ratios := []UserModelRatio{}
	err := DB.Where("user_id = ?", userId).Order("model asc").Find(&ratios).Error
	return ratios, err
}

// ReplaceUserModelRatios saves the complete list of a user's ratios.
func ReplaceUserModelRatios(userId int, ratios []UserModelRatio) error {
	models := make([]string, 0, len(ratios))
	for index := range ratios {
		ratio := &ratios[index]
		if ratio.Model == "" || len(ratio.Model) > 191 || slices.Contains(models, ratio.Model) {
			return common.NewMessage("Each model needs its own ratio")
		}
		if !operation_setting.ValidModelRatio(ratio.Ratio) {
			return common.NewMessage("Model ratios must be between 0.01 and 100")
		}
		models = append(models, ratio.Model)
		ratio.Id, ratio.UserId = 0, userId
	}
	return DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("user_id = ?", userId).Delete(&UserModelRatio{}).Error; err != nil {
			return err
		}
		if len(ratios) == 0 {
			return nil
		}
		return tx.Create(&ratios).Error
	})
}

// Sources of the factor on a balance charge.
const (
	WalletRatioUser = "user"
	WalletRatioVip  = "vip"
)

// VipModelDiscount returns the VIP factor of a model, or of its base model.
func VipModelDiscount(modelName string) (float64, bool) {
	setting := operation_setting.GetVipSetting()
	if discount, ok := setting.ModelDiscount(modelName); ok {
		return discount, true
	}
	return setting.ModelDiscount(ratio_setting.RoutingMatchModelName(modelName))
}

// WalletModelRatio returns the factor on the user's balance charge for a
// model: the user's own ratio, else the VIP discount, else 1. They never add up.
func WalletModelRatio(userId int, modelName string) (float64, string, error) {
	var own []UserModelRatio
	names := []string{modelName, ratio_setting.RoutingMatchModelName(modelName)}
	if err := DB.Where("user_id = ? AND model IN ?", userId, names).Find(&own).Error; err != nil {
		return 1, "", err
	}
	// The model's own entry comes before that of its base model.
	for _, name := range names {
		index := slices.IndexFunc(own, func(ratio UserModelRatio) bool { return ratio.Model == name })
		if index >= 0 && operation_setting.ValidModelRatio(own[index].Ratio) {
			return own[index].Ratio, WalletRatioUser, nil
		}
	}
	discount, ok := VipModelDiscount(modelName)
	if !ok {
		return 1, "", nil
	}
	vip, err := GetUserVip(userId)
	if err != nil || !vip.Active(common.GetTimestamp()) {
		return 1, "", err
	}
	return discount, WalletRatioVip, nil
}

// whereUserKeyword matches a user by ID, username or email in a joined query.
func whereUserKeyword(query *gorm.DB, keyword string) *gorm.DB {
	pattern := "%" + keyword + "%"
	return query.Where("(users.username LIKE ? OR users.email LIKE ? OR users.id = ?)", pattern, pattern, common.String2Int(keyword))
}

// ActiveVipUsers returns the users whose membership is in force.
func ActiveVipUsers(now int64) (map[int]bool, error) {
	var ids []int
	if err := DB.Model(&UserVip{}).Where("end_time > ?", now).Pluck("user_id", &ids).Error; err != nil {
		return nil, err
	}
	active := make(map[int]bool, len(ids))
	for _, id := range ids {
		active[id] = true
	}
	return active, nil
}
