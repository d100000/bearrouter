package model

import (
	"github.com/QuantumNous/new-api/common"
)

// SubscriberUser is the account part of a subscriber.
type SubscriberUser struct {
	Id       int
	Username string
	Email    string
	Setting  string
}

// ListSubscriberUsers returns the accounts that have or had a subscription.
func ListSubscriberUsers(keyword string) ([]SubscriberUser, error) {
	query := DB.Table("users").Select("users.id, users.username, users.email, users.setting").
		Where("users.deleted_at IS NULL AND users.id IN (?)", DB.Model(&UserSubscription{}).Select("user_id"))
	if keyword != "" {
		query = whereUserKeyword(query, keyword)
	}
	var users []SubscriberUser
	err := query.Scan(&users).Error
	return users, err
}

// ListLatestSubscriptions returns one subscription per user: the one in
// force, or else the last one. planId 0 means every plan.
func ListLatestSubscriptions(userId int) ([]UserSubscription, error) {
	query := DB.Order("id asc")
	if userId > 0 {
		query = query.Where("user_id = ?", userId)
	}
	var subs []UserSubscription
	if err := query.Find(&subs).Error; err != nil {
		return nil, err
	}
	now := common.GetTimestamp()
	latest := make(map[int]int, len(subs))
	result := make([]UserSubscription, 0, len(subs))
	for _, sub := range subs {
		index, ok := latest[sub.UserId]
		if !ok {
			latest[sub.UserId] = len(result)
			result = append(result, sub)
			continue
		}
		current := &result[index]
		active, currentActive := sub.InForce(now), current.InForce(now)
		if active && !currentActive || active == currentActive && sub.EndTime >= current.EndTime {
			*current = sub
		}
	}
	return result, nil
}

// InForce reports whether the subscription can be used at now.
func (s *UserSubscription) InForce(now int64) bool { return s.Status == "active" && s.EndTime > now }

// ListSubscriptionsBetween returns the subscriptions that were in force at any
// time of the range.
func ListSubscriptionsBetween(from, to int64) ([]UserSubscription, error) {
	var subs []UserSubscription
	err := DB.Where("start_time < ? AND end_time > ?", to, from).Order("id asc").Find(&subs).Error
	return subs, err
}

// GetUsageDaysOf returns the daily rows of the users (all when empty) since a
// day.
func GetUsageDaysOf(userId int, fromDay string) ([]SubscriptionUsageDay, error) {
	query := DB.Where("day >= ?", fromDay)
	if userId > 0 {
		query = query.Where("user_id = ?", userId)
	}
	var rows []SubscriptionUsageDay
	err := query.Find(&rows).Error
	return rows, err
}

// UsageFactGroup is the usage summed over some of its dimensions.
type UsageFactGroup struct {
	Day         string
	UserId      int
	PlanId      int
	Source      string
	ModelName   string
	ChannelId   int
	Requests    int64
	Quota       int64
	Cost        float64
	CostUnknown int64
}

// SumUsageFacts sums the usage of a day range by the given columns. An empty
// source covers both funding sources and userId 0 every user.
func SumUsageFacts(fromDay, toDay, source string, userId int, columns ...string) ([]UsageFactGroup, error) {
	selected := ""
	group := ""
	for index, column := range columns {
		if index > 0 {
			group += ", "
		}
		group += column
		selected += column + ", "
	}
	query := DB.Model(&UsageFact{}).
		Select(selected+"SUM(requests) AS requests, SUM(quota) AS quota, SUM(cost) AS cost, SUM(cost_unknown) AS cost_unknown").
		Where("day >= ? AND day <= ?", fromDay, toDay)
	if source != "" {
		query = query.Where("source = ?", source)
	}
	if userId > 0 {
		query = query.Where("user_id = ?", userId)
	}
	if group != "" {
		query = query.Group(group)
	}
	var rows []UsageFactGroup
	err := query.Scan(&rows).Error
	return rows, err
}

// UsageSourceCount is the number of keys or addresses a user called from.
type UsageSourceCount struct {
	UserId int
	Kind   string
	Total  int
	// Busiest is the highest number of addresses of one day.
	Busiest int
}

// CountUsageSources counts the distinct keys and addresses since a day.
func CountUsageSources(userId int, fromDay string) ([]UsageSourceCount, error) {
	totals := DB.Model(&UsageSource{}).Select("user_id, kind, COUNT(DISTINCT value) AS total").Where("day >= ?", fromDay)
	daily := DB.Model(&UsageSource{}).Select("user_id, kind, COUNT(*) AS busiest").Where("day >= ?", fromDay)
	if userId > 0 {
		totals, daily = totals.Where("user_id = ?", userId), daily.Where("user_id = ?", userId)
	}
	var counts, days []UsageSourceCount
	if err := totals.Group("user_id, kind").Scan(&counts).Error; err != nil {
		return nil, err
	}
	if err := daily.Group("user_id, kind, day").Scan(&days).Error; err != nil {
		return nil, err
	}
	index := make(map[UsageSourceCount]int, len(counts))
	for position, count := range counts {
		index[UsageSourceCount{UserId: count.UserId, Kind: count.Kind}] = position
	}
	for _, day := range days {
		if position, ok := index[UsageSourceCount{UserId: day.UserId, Kind: day.Kind}]; ok {
			counts[position].Busiest = max(counts[position].Busiest, day.Busiest)
		}
	}
	return counts, nil
}

const (
	UsageSourceKindKey = usageSourceKey
	UsageSourceKindIP  = usageSourceIP
)

// ListPaidOrdersBetween returns the orders completed in a time range.
func ListPaidOrdersBetween(from, to int64) ([]SubscriptionOrder, error) {
	var orders []SubscriptionOrder
	err := DB.Where("status = ? AND complete_time >= ? AND complete_time < ?", common.TopUpStatusSuccess, from, to).Order("complete_time asc, id asc").Find(&orders).Error
	return orders, err
}

// CountOrdersByStatus counts the orders created in a time range.
func CountOrdersByStatus(from, to int64) (map[string]int64, error) {
	var rows []struct {
		Status string
		Total  int64
	}
	if err := DB.Model(&SubscriptionOrder{}).Select("status, COUNT(*) AS total").
		Where("create_time >= ? AND create_time < ?", from, to).Group("status").Scan(&rows).Error; err != nil {
		return nil, err
	}
	counts := make(map[string]int64, len(rows))
	for _, row := range rows {
		counts[row.Status] = row.Total
	}
	return counts, nil
}

// ListCommissionsSince returns the order commissions created since a time.
func ListCommissionsSince(from int64) ([]SubscriptionCommission, error) {
	var rows []SubscriptionCommission
	err := DB.Where("created_at >= ?", from).Order("id asc").Find(&rows).Error
	return rows, err
}

// CommissionQuotaByOrder returns the commission each order paid.
func CommissionQuotaByOrder(orderIds []int) (map[int]int, error) {
	var rows []SubscriptionCommission
	if len(orderIds) > 0 {
		if err := DB.Select("order_id", "commission_quota").Where("order_id IN ?", orderIds).Find(&rows).Error; err != nil {
			return nil, err
		}
	}
	paid := make(map[int]int, len(rows))
	for _, row := range rows {
		paid[row.OrderId] = row.CommissionQuota
	}
	return paid, nil
}

// CommissionRow is an order commission with the accounts it belongs to.
type CommissionRow struct {
	SubscriptionCommission
	InviterName string              `json:"inviter_name,omitempty"`
	InviteeName string              `json:"invitee_name"`
	PlanI18n    map[string]PlanText `json:"plan_i18n" gorm:"-"`
	Ratio       float64             `json:"ratio" gorm:"-"`
}

// ListOrderCommissions returns commissions, the newest first. inviterId 0
// lists every inviter's, filtered by the inviter's or invitee's name.
func ListOrderCommissions(inviterId int, keyword string, offset, limit int) ([]CommissionRow, int64, error) {
	query := DB.Table("subscription_commissions").
		Joins("LEFT JOIN users AS inviters ON inviters.id = subscription_commissions.inviter_id").
		Joins("LEFT JOIN users AS invitees ON invitees.id = subscription_commissions.invitee_id")
	if inviterId > 0 {
		query = query.Where("subscription_commissions.inviter_id = ?", inviterId)
	}
	if keyword != "" {
		pattern := "%" + keyword + "%"
		query = query.Where("(inviters.username LIKE ? OR invitees.username LIKE ? OR subscription_commissions.trade_no = ?)", pattern, pattern, keyword)
	}
	var total int64
	if err := query.Count(&total).Error; err != nil {
		return nil, 0, err
	}
	rows := []CommissionRow{}
	if err := query.Select("subscription_commissions.*, inviters.username AS inviter_name, invitees.username AS invitee_name").
		Order("subscription_commissions.id desc").Offset(offset).Limit(limit).Scan(&rows).Error; err != nil {
		return nil, 0, err
	}
	texts, err := SubscriptionPlanTexts()
	if err != nil {
		return nil, 0, err
	}
	for index := range rows {
		rows[index].PlanI18n = texts[rows[index].PlanId].I18n
		rows[index].Ratio = float64(rows[index].RatioBp) / 100
	}
	return rows, total, nil
}

// GetChannelNames returns the channel names by ID.
func GetChannelNames(ids []int) (map[int]string, error) {
	var rows []struct {
		Id   int
		Name string
	}
	if len(ids) > 0 {
		if err := DB.Model(&Channel{}).Select("id", "name").Where("id IN ?", ids).Scan(&rows).Error; err != nil {
			return nil, err
		}
	}
	names := make(map[int]string, len(rows))
	for _, row := range rows {
		names[row.Id] = row.Name
	}
	return names, nil
}

// HighestModelCostRatios returns for each enabled model the highest
// procurement ratio of the channels that serve it.
func HighestModelCostRatios() (map[string]float64, error) {
	var rows []struct {
		Model     string
		CostRatio float64
	}
	err := DB.Table("abilities").Select("abilities.model AS model, MAX(channels.cost_ratio) AS cost_ratio").
		Joins("JOIN channels ON channels.id = abilities.channel_id").
		Where("abilities.enabled = ? AND channels.cost_ratio IS NOT NULL", true).
		Group("abilities.model").Scan(&rows).Error
	if err != nil {
		return nil, err
	}
	ratios := make(map[string]float64, len(rows))
	for _, row := range rows {
		ratios[row.Model] = row.CostRatio
	}
	return ratios, nil
}
