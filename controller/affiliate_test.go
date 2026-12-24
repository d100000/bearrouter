package controller

import (
	"context"
	"fmt"
	"math"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/config"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

const affiliateTestLevels = `[
	{"id":1,"name":"Bronze","ratio":5,"min_consumed":0,"min_invites":0},
	{"id":2,"name":"Silver","ratio":10,"min_consumed":10000,"min_invites":2},
	{"id":3,"name":"Gold","ratio":20,"min_consumed":50000,"min_invites":3}
]`

type affiliateTest struct {
	t *testing.T
}

func setupAffiliateTest(t *testing.T) affiliateTest {
	t.Helper()
	db := setupManageUserTestDB(t)
	require.NoError(t, db.AutoMigrate(&model.AffiliateProfile{}, &model.AffiliateInvitee{}))
	require.NoError(t, db.AutoMigrate(model.MembershipTables()...))
	previousNew, previousInvitee := common.QuotaForNewUser, common.QuotaForInvitee
	common.QuotaForNewUser, common.QuotaForInvitee = 0, 0
	confirmPaymentComplianceForTest(t)
	test := affiliateTest{t}
	defaults := map[string]string{
		"commission_enabled": "false", "default_ratio": "0", "auto_upgrade_enabled": "true",
		"upgrade_basis": "consumption", "levels": "[]",
	}
	test.configure(defaults)
	t.Cleanup(func() {
		common.QuotaForNewUser, common.QuotaForInvitee = previousNew, previousInvitee
		test.configure(defaults)
	})
	return test
}

func (a affiliateTest) configure(values map[string]string) {
	a.t.Helper()
	options := map[string]string{}
	for key, value := range values {
		require.NoError(a.t, operation_setting.ValidateAffiliateOption("affiliate_setting."+key, value), key)
		options["affiliate_setting."+key] = value
	}
	require.NoError(a.t, config.GlobalConfig.LoadFromDB(options))
}

func (a affiliateTest) user(name string, inviterID int) *model.User {
	a.t.Helper()
	user := &model.User{Username: name, Password: "hashed-password", Role: common.RoleCommonUser, Status: common.UserStatusEnabled, Group: "default", AffCode: name, InviterId: inviterID}
	// users.aff_count stays at zero, as on a site without a fixed inviter
	// reward: levels count the invited accounts themselves.
	require.NoError(a.t, model.DB.Create(user).Error)
	return user
}

// consume moves the account's used quota, as billing does.
func (a affiliateTest) consume(user *model.User, quota int) {
	a.t.Helper()
	require.NoError(a.t, model.DB.Model(&model.User{}).Where("id = ?", user.Id).
		Update("used_quota", model.DB.Raw("used_quota + ?", quota)).Error)
}

func (a affiliateTest) settle() service.AffiliateSettlementSummary {
	a.t.Helper()
	summary, err := service.RunAffiliateSettlement(context.Background())
	require.NoError(a.t, err)
	require.Zero(a.t, summary.Failed)
	return summary
}

// balance returns the inviter's commission balance and lifetime commission.
func (a affiliateTest) balance(user *model.User) (int, int) {
	a.t.Helper()
	var stored model.User
	require.NoError(a.t, model.DB.Select("aff_quota", "aff_history").First(&stored, user.Id).Error)
	return stored.AffQuota, stored.AffHistoryQuota
}

func (a affiliateTest) info(user *model.User) model.AffiliateUserInfo {
	a.t.Helper()
	infos, err := service.AffiliateInfoForUsers([]int{user.Id})
	require.NoError(a.t, err)
	return infos[user.Id]
}

func TestAffiliateCommissionPaysOnlyNewConsumption(t *testing.T) {
	test := setupAffiliateTest(t)
	inviter := test.user("inviter", 0)
	invitee := test.user("invitee", inviter.Id)
	plain := test.user("not-invited", 0)
	test.consume(invitee, 40000)
	test.consume(plain, 90000)

	// Switched off: nothing is tracked or paid.
	assert.Zero(t, test.settle())
	assert.False(t, model.HasAffiliateInvitees())

	// Switched on without the compliance confirmation: still nothing.
	test.configure(map[string]string{"commission_enabled": "true", "default_ratio": "10"})
	payment := operation_setting.GetPaymentSetting()
	payment.ComplianceConfirmed = false
	assert.Zero(t, test.settle())
	payment.ComplianceConfirmed = true

	// Switched on: what was consumed before counts toward the level only.
	summary := test.settle()
	assert.Equal(t, 1, summary.Started)
	assert.Zero(t, summary.Commission)
	quota, history := test.balance(inviter)
	assert.Zero(t, quota)
	assert.Zero(t, history)
	assert.EqualValues(t, 40000, test.info(inviter).InviteeConsumed)

	// New consumption is paid at the default ratio, once.
	test.consume(invitee, 12345)
	summary = test.settle()
	assert.EqualValues(t, 12345, summary.Consumed)
	assert.EqualValues(t, 1234, summary.Commission)
	assert.Zero(t, test.settle().Settled)
	quota, history = test.balance(inviter)
	assert.Equal(t, 1234, quota)
	assert.Equal(t, 1234, history)
	// The half unit left over is paid with the next consumption.
	test.consume(invitee, 5)
	assert.EqualValues(t, 1, test.settle().Commission)
	info := test.info(inviter)
	assert.EqualValues(t, 52350, info.InviteeConsumed)
	assert.EqualValues(t, 1235, info.CommissionTotal)
	assert.InDelta(t, 10, info.Ratio, 0.001)

	// A refund pays nothing back and is not paid twice.
	test.consume(invitee, -2350)
	assert.Zero(t, test.settle().Settled)
	test.consume(invitee, 2000)
	assert.Zero(t, test.settle().Settled)
	test.consume(invitee, 1350)
	assert.EqualValues(t, 100, test.settle().Commission)

	// What is consumed while the commission is off is never paid.
	test.configure(map[string]string{"commission_enabled": "false"})
	test.consume(invitee, 30000)
	summary = test.settle()
	assert.EqualValues(t, 30000, summary.Consumed)
	assert.Zero(t, summary.Commission)
	test.configure(map[string]string{"commission_enabled": "true"})
	assert.Zero(t, test.settle().Settled)
	quota, _ = test.balance(inviter)
	assert.Equal(t, 1335, quota)

	// A disabled inviter earns nothing and gets nothing afterwards for it.
	require.NoError(t, model.DB.Model(&model.User{}).Where("id = ?", inviter.Id).Update("status", common.UserStatusDisabled).Error)
	test.consume(invitee, 10000)
	assert.Zero(t, test.settle().Commission)
	require.NoError(t, model.DB.Model(&model.User{}).Where("id = ?", inviter.Id).Update("status", common.UserStatusEnabled).Error)
	assert.Zero(t, test.settle().Settled)
}

func TestAffiliateCommissionSkipsSignupGiftAndSmallRatios(t *testing.T) {
	test := setupAffiliateTest(t)
	common.QuotaForNewUser, common.QuotaForInvitee = 3000, 2000
	test.configure(map[string]string{"commission_enabled": "true", "default_ratio": "0.15"})
	inviter := test.user("inviter", 0)
	invitee := test.user("invitee", inviter.Id)
	test.consume(invitee, 1000)
	assert.Equal(t, 1, test.settle().Started)

	// The gift of 5000 covers the first 5000 consumed; 1000 were already used.
	test.consume(invitee, 3000)
	assert.Zero(t, test.settle().Commission)
	test.consume(invitee, 1400)
	// 400 above the gift at 0.15% is 0.6 of a unit.
	assert.Zero(t, test.settle().Commission)
	test.consume(invitee, 300)
	// 0.6 carried plus 0.45.
	assert.EqualValues(t, 1, test.settle().Commission)
	quota, _ := test.balance(inviter)
	assert.Equal(t, 1, quota)
}

func TestAffiliateLevelsRatiosAndUpgrades(t *testing.T) {
	test := setupAffiliateTest(t)
	test.configure(map[string]string{"commission_enabled": "true", "default_ratio": "1", "levels": affiliateTestLevels})
	inviter := test.user("inviter", 0)
	first := test.user("first", inviter.Id)
	test.settle()
	// The base level has no threshold.
	assert.Equal(t, "Bronze", test.info(inviter).LevelName)

	// Paid at the level held when the consumption is settled, then upgraded.
	test.consume(first, 20000)
	summary := test.settle()
	assert.EqualValues(t, 1000, summary.Commission)
	assert.Equal(t, 1, summary.Upgraded)
	assert.Equal(t, "Silver", test.info(inviter).LevelName)
	test.consume(first, 1000)
	assert.EqualValues(t, 100, test.settle().Commission)

	// Both thresholds: enough consumption but too few invitees stays put.
	test.configure(map[string]string{"upgrade_basis": "both"})
	test.consume(first, 40000)
	assert.EqualValues(t, 4000, test.settle().Commission)
	assert.Equal(t, "Silver", test.info(inviter).LevelName)
	test.user("second", inviter.Id)
	test.user("third", inviter.Id)
	assert.Equal(t, 1, test.settle().Upgraded)
	assert.Equal(t, "Gold", test.info(inviter).LevelName)

	// Invitations alone.
	test.configure(map[string]string{"upgrade_basis": "invites"})
	recruiter := test.user("recruiter", 0)
	test.user("r1", recruiter.Id)
	test.user("r2", recruiter.Id)
	test.settle()
	assert.Equal(t, "Silver", test.info(recruiter).LevelName)
	overview, err := service.GetAffiliateOverview(recruiter.Id)
	require.NoError(t, err)
	assert.True(t, overview.Enabled)
	assert.Equal(t, "invites", overview.Basis)
	assert.Equal(t, 2, overview.InviteCount)
	assert.Len(t, overview.Levels, 3)
	assert.InDelta(t, 10, overview.Ratio, 0.001)
	// Someone who has invited nobody holds the base level too.
	loner := test.user("loner", 0)
	overview, err = service.GetAffiliateOverview(loner.Id)
	require.NoError(t, err)
	assert.Equal(t, "Bronze", overview.LevelName)

	// An admin's choice: a locked level is not upgraded, a level is never
	// lowered automatically, and the inviter's own ratio comes first.
	response := updateAffiliate(t, recruiter.Id, `{"level_id":1,"level_locked":true,"custom_ratio":null}`)
	require.True(t, response.Success, response.Message)
	test.user("r3", recruiter.Id)
	test.settle()
	info := test.info(recruiter)
	assert.Equal(t, "Bronze", info.LevelName)
	assert.True(t, info.LevelLocked)
	assert.InDelta(t, 5, info.Ratio, 0.001)
	response = updateAffiliate(t, recruiter.Id, `{"level_id":1,"level_locked":false,"custom_ratio":12.5}`)
	require.True(t, response.Success, response.Message)
	// Unlocking applies the earned level at once.
	assert.Equal(t, "Gold", response.Data.LevelName)
	require.NotNil(t, response.Data.CustomRatio)
	assert.InDelta(t, 12.5, *response.Data.CustomRatio, 0.001)
	assert.InDelta(t, 12.5, response.Data.Ratio, 0.001)
	recruited := test.user("r4", recruiter.Id)
	test.settle()
	test.consume(recruited, 8000)
	assert.EqualValues(t, 1000, test.settle().Commission)

	// A level removed from the settings falls back to the default ratio.
	response = updateAffiliate(t, recruiter.Id, `{"level_id":3,"level_locked":true}`)
	require.True(t, response.Success, response.Message)
	test.configure(map[string]string{"levels": `[{"id":1,"name":"Bronze","ratio":5,"min_consumed":0,"min_invites":0}]`})
	info = test.info(recruiter)
	assert.Zero(t, info.LevelID)
	assert.InDelta(t, 1, info.Ratio, 0.001)
	test.configure(map[string]string{"levels": affiliateTestLevels})

	// Invalid requests change nothing.
	for _, body := range []string{`{"level_id":9}`, `{"level_id":1,"custom_ratio":100.5}`, `{"level_id":1,"custom_ratio":-1}`, `not json`} {
		assert.False(t, updateAffiliate(t, recruiter.Id, body).Success, body)
	}
	assert.False(t, updateAffiliate(t, 987654, `{"level_id":0}`).Success)

	// The admin list carries the fields.
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, "/api/user/?p=1&page_size=100", nil)
	c.Set("role", common.RoleRootUser)
	GetAllUsers(c)
	var list struct {
		Success bool `json:"success"`
		Data    struct {
			Items []struct {
				Username  string                   `json:"username"`
				Affiliate *model.AffiliateUserInfo `json:"affiliate"`
			} `json:"items"`
		} `json:"data"`
	}
	require.NoError(t, common.Unmarshal(recorder.Body.Bytes(), &list))
	require.True(t, list.Success)
	found := false
	for _, item := range list.Data.Items {
		require.NotNil(t, item.Affiliate, item.Username)
		if item.Username == "inviter" {
			found = true
			assert.Equal(t, "Gold", item.Affiliate.LevelName)
			assert.EqualValues(t, 61000, item.Affiliate.InviteeConsumed)
			assert.EqualValues(t, 5100, item.Affiliate.CommissionTotal)
			assert.Equal(t, 3, item.Affiliate.InviteCount)
		}
	}
	assert.True(t, found)
}

func saveAffiliateOption(t *testing.T, key, value string) string {
	t.Helper()
	body, err := common.Marshal(OptionUpdateRequest{Key: "affiliate_setting." + key, Value: value})
	require.NoError(t, err)
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodPut, "/api/option/", strings.NewReader(string(body)))
	c.Set("id", 9999)
	c.Set("role", common.RoleRootUser)
	c.Set("username", "root-operator")
	UpdateOption(c)
	return recorder.Body.String()
}

func TestAffiliateLevelSaveReleasesHoldersOfRemovedLevels(t *testing.T) {
	test := setupAffiliateTest(t)
	require.NoError(t, model.DB.AutoMigrate(&model.Option{}, &model.SystemTask{}))
	common.OptionMapRWMutex.Lock()
	previousOptions := common.OptionMap
	common.OptionMap = map[string]string{}
	common.OptionMapRWMutex.Unlock()
	t.Cleanup(func() {
		common.OptionMapRWMutex.Lock()
		common.OptionMap = previousOptions
		common.OptionMapRWMutex.Unlock()
	})
	test.configure(map[string]string{"commission_enabled": "true", "default_ratio": "1", "auto_upgrade_enabled": "false", "levels": affiliateTestLevels})
	gold, silver := test.user("gold", 0), test.user("silver", 0)
	require.True(t, updateAffiliate(t, gold.Id, `{"level_id":3,"level_locked":true}`).Success)
	require.True(t, updateAffiliate(t, silver.Id, `{"level_id":2}`).Success)

	// Gold is removed: its holder leaves the level and is unlocked. The
	// holder of a level that stays keeps it.
	withoutGold := `[{"id":1,"name":"Bronze","ratio":5,"min_consumed":0,"min_invites":0},{"id":2,"name":"Silver","ratio":10,"min_consumed":10000,"min_invites":2}]`
	assert.Contains(t, saveAffiliateOption(t, "levels", withoutGold), `"success":true`)
	info := test.info(gold)
	assert.Zero(t, info.LevelID)
	assert.False(t, info.LevelLocked)
	assert.InDelta(t, 1, info.Ratio, 0.001)
	assert.Equal(t, "Silver", test.info(silver).LevelName)

	// A level added later under the same ID does not inherit that holder.
	partner := strings.Replace(affiliateTestLevels, `"name":"Gold","ratio":20`, `"name":"Partner","ratio":40`, 1)
	require.Contains(t, partner, "Partner")
	assert.Contains(t, saveAffiliateOption(t, "levels", partner), `"success":true`)
	info = test.info(gold)
	assert.Zero(t, info.LevelID)
	assert.InDelta(t, 1, info.Ratio, 0.001)
	// An invalid list is refused and changes nobody's level.
	assert.Contains(t, saveAffiliateOption(t, "levels", "{}"), `"success":false`)
	assert.Equal(t, "Silver", test.info(silver).LevelName)

	// The switch takes "true" and "false" only: another spelling of true
	// would pass the compliance check and still be loaded as true.
	payment := operation_setting.GetPaymentSetting()
	payment.ComplianceConfirmed = false
	for _, value := range []string{"1", "t", "True", "TRUE", "true", ""} {
		assert.Contains(t, saveAffiliateOption(t, "commission_enabled", value), `"success":false`, value)
	}
	assert.Contains(t, saveAffiliateOption(t, "commission_enabled", "false"), `"success":true`)
	payment.ComplianceConfirmed = true
	assert.Contains(t, saveAffiliateOption(t, "commission_enabled", "1"), `"success":false`)
	assert.Contains(t, saveAffiliateOption(t, "commission_enabled", "true"), `"success":true`)
}

// The commission balance is a wallet amount, not a single request's charge:
// it is not limited to 32 bits.
// The rows of one inviter are written at the same moment by the settlement
// of several invitees, by a level upgrade, and by the first tracking of new
// invitees. Every writer takes its locks in one order: none fails on a lock,
// and no consumption is paid twice or lost.
func TestAffiliateSettlementInParallel(t *testing.T) {
	test := setupAffiliateTest(t)
	if common.MainDatabaseType() == common.DatabaseTypeSQLite {
		// SQLite has one writer, and this test database has no busy timeout.
		sqlDB, err := model.DB.DB()
		require.NoError(t, err)
		sqlDB.SetMaxOpenConns(1)
	}
	test.configure(map[string]string{
		"commission_enabled": "true", "default_ratio": "10",
		// One ratio at every level, so that the total does not depend on
		// which settlement runs before the upgrade.
		"levels": `[{"id":1,"name":"Bronze","ratio":10,"min_consumed":0,"min_invites":0},{"id":2,"name":"Silver","ratio":10,"min_consumed":4000,"min_invites":0}]`,
	})
	policy := service.AffiliatePolicy()
	require.True(t, policy.Pay)
	const perInviter = 8
	inviters := []*model.User{test.user("inviter-a", 0), test.user("inviter-b", 0)}
	var invitees []model.InvitedUser
	for index := 0; index < perInviter; index++ {
		for _, inviter := range inviters {
			user := test.user(fmt.Sprintf("invitee-%d-%d", inviter.Id, index), inviter.Id)
			invitees = append(invitees, model.InvitedUser{Id: user.Id, InviterId: inviter.Id})
		}
	}
	parallel := func(work []func() error) {
		t.Helper()
		errs := make([]error, len(work))
		start := make(chan struct{})
		var group sync.WaitGroup
		for index := range work {
			group.Add(1)
			go func() {
				defer group.Done()
				<-start
				errs[index] = work[index]()
			}()
		}
		close(start)
		group.Wait()
		for _, err := range errs {
			require.NoError(t, err)
		}
	}

	// The first invitees of an inviter create its profile.
	var tracking []func() error
	for _, invitee := range invitees {
		tracking = append(tracking, func() error {
			started, err := model.StartAffiliateTracking(invitee, 0)
			if err == nil && !started {
				return fmt.Errorf("invitee %d was not tracked", invitee.Id)
			}
			return err
		})
	}
	parallel(tracking)

	require.NoError(t, model.DB.Model(&model.User{}).Where("inviter_id > ?", 0).Update("used_quota", 1000).Error)
	var settling []func() error
	for _, invitee := range invitees {
		settling = append(settling, func() error {
			settled, err := model.SettleAffiliateInvitee(invitee.Id, policy)
			if err == nil && settled.Commission != 100 {
				return fmt.Errorf("invitee %d paid %d", invitee.Id, settled.Commission)
			}
			return err
		})
	}
	for _, inviter := range inviters {
		for range 4 {
			settling = append(settling, func() error {
				_, err := model.UpgradeAffiliateLevel(inviter.Id, policy)
				return err
			})
		}
	}
	parallel(settling)

	for _, inviter := range inviters {
		quota, history := test.balance(inviter)
		assert.Equal(t, perInviter*100, quota)
		assert.Equal(t, perInviter*100, history)
		level, err := model.UpgradeAffiliateLevel(inviter.Id, policy)
		require.NoError(t, err)
		assert.Equal(t, 2, level)
		info := test.info(inviter)
		assert.EqualValues(t, perInviter*1000, info.InviteeConsumed)
		assert.EqualValues(t, perInviter*100, info.CommissionTotal)
		assert.Equal(t, perInviter, info.InviteCount)
	}
	// Nothing is left to pay.
	assert.Zero(t, test.settle().Settled)
}

func TestAffiliateCommissionBalanceUsesWalletBound(t *testing.T) {
	test := setupAffiliateTest(t)
	test.configure(map[string]string{"commission_enabled": "true", "default_ratio": "10"})
	inviter := test.user("inviter", 0)
	invitee := test.user("invitee", inviter.Id)
	test.settle()
	setBalance := func(quota int64) {
		require.NoError(t, model.DB.Model(&model.User{}).Where("id = ?", inviter.Id).
			Updates(map[string]any{"aff_quota": quota, "aff_history": quota}).Error)
	}
	balance := func() (quota, history int64) {
		row := model.DB.Model(&model.User{}).Select("aff_quota", "aff_history").Where("id = ?", inviter.Id).Row()
		require.NoError(t, row.Scan(&quota, &history))
		return quota, history
	}

	setBalance(math.MaxInt32 - 10)
	test.consume(invitee, 10000)
	summary := test.settle()
	assert.Zero(t, summary.Deferred)
	assert.EqualValues(t, 1000, summary.Commission)
	quota, history := balance()
	assert.EqualValues(t, int64(math.MaxInt32)+990, quota)
	assert.EqualValues(t, int64(math.MaxInt32)+990, history)

	// A balance that cannot hold the payment leaves the consumption for a
	// later run instead of dropping or truncating it.
	setBalance(common.MaxWalletQuota - 5)
	test.consume(invitee, 10000)
	summary = test.settle()
	assert.Equal(t, 1, summary.Deferred)
	assert.Zero(t, summary.Commission)
	quota, _ = balance()
	assert.EqualValues(t, common.MaxWalletQuota-5, quota)
	setBalance(0)
	summary = test.settle()
	assert.Zero(t, summary.Deferred)
	assert.EqualValues(t, 1000, summary.Commission)
	quota, history = balance()
	assert.EqualValues(t, 1000, quota)
	assert.EqualValues(t, 1000, history)
}

func TestAffiliateSettingValidation(t *testing.T) {
	valid := map[string]string{
		"default_ratio": "12.5", "upgrade_basis": "both", "levels": affiliateTestLevels, "commission_enabled": "true",
	}
	for key, value := range valid {
		assert.NoError(t, operation_setting.ValidateAffiliateOption("affiliate_setting."+key, value), key)
	}
	invalid := map[string][]string{
		"default_ratio":        {"-1", "100.01", "NaN", "abc", ""},
		"upgrade_basis":        {"", "either"},
		"commission_enabled":   {"1", "True", ""},
		"auto_upgrade_enabled": {"0", "yes"},
		"levels": {
			"{}", `[{"id":0,"name":"A","ratio":1}]`, `[{"id":1,"name":"A","ratio":1},{"id":1,"name":"B","ratio":2}]`,
			`[{"id":1,"name":" ","ratio":1}]`, `[{"id":1,"name":"` + strings.Repeat("长", 33) + `","ratio":1}]`,
			`[{"id":1,"name":"A","ratio":101}]`, `[{"id":1,"name":"A","ratio":1,"min_consumed":-1}]`,
			`[{"id":1,"name":"A","ratio":1,"min_invites":-1}]`,
			"[" + strings.TrimSuffix(strings.Repeat(`{"id":1,"name":"A","ratio":1},`, 11), ",") + "]",
		},
	}
	for key, values := range invalid {
		for _, value := range values {
			assert.Error(t, operation_setting.ValidateAffiliateOption("affiliate_setting."+key, value), "%s=%s", key, value)
		}
	}
	assert.Equal(t, 0, operation_setting.AffiliateRatioBasisPoints(-3))
	assert.Equal(t, 1250, operation_setting.AffiliateRatioBasisPoints(12.5))
	assert.Equal(t, 10000, operation_setting.AffiliateRatioBasisPoints(250))
}

type affiliateBoardPage[T any] struct {
	Total int `json:"total"`
	Items []T `json:"items"`
}

// affiliateBoard calls an endpoint of the commission board and decodes its data.
func affiliateBoard[T any](t *testing.T, handler gin.HandlerFunc, target string, params ...gin.Param) (bool, T) {
	t.Helper()
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodGet, target, nil)
	c.Params = params
	handler(c)
	var response struct {
		Success bool `json:"success"`
		Data    T    `json:"data"`
	}
	require.NoError(t, common.Unmarshal(recorder.Body.Bytes(), &response), recorder.Body.String())
	return response.Success, response.Data
}

func TestAffiliateBoardListsInvitersAndInvitees(t *testing.T) {
	test := setupAffiliateTest(t)
	test.configure(map[string]string{"commission_enabled": "true", "default_ratio": "10"})
	big := test.user("big-inviter", 0)
	wide := test.user("wide_inviter", 0)
	// Holds a ratio of its own and has invited nobody.
	own := test.user("wide-own-ratio", 0)
	test.user("bystander", 0)
	whale := test.user("whale", big.Id)
	first := test.user("wide-a", wide.Id)
	test.user("wide-b", wide.Id)
	gone := test.user("wide-gone", wide.Id)
	require.True(t, updateAffiliate(t, wide.Id, `{"level_id":0,"level_locked":false,"custom_ratio":100}`).Success)
	require.True(t, updateAffiliate(t, own.Id, `{"level_id":0,"level_locked":false,"custom_ratio":12.5}`).Success)
	test.settle()
	test.consume(whale, 50000)
	test.consume(first, 20000)
	test.settle()
	// Invited after the last run: part of the invitations, not counted yet.
	late := test.user("wide-late", wide.Id)
	test.consume(late, 300)
	require.NoError(t, model.DB.Delete(&model.User{}, gone.Id).Error)
	// An inviter whose own account was deleted is in neither the list nor
	// the totals, and neither is the account it invited.
	left := test.user("left-inviter", 0)
	test.user("left-invitee", left.Id)
	require.NoError(t, model.DB.Delete(&model.User{}, left.Id).Error)

	ok, totals := affiliateBoard[model.AffiliateTotals](t, GetAffiliateTotals, "/api/affiliate/totals")
	require.True(t, ok)
	assert.Equal(t, model.AffiliateTotals{Inviters: 2, Invitees: 4, InviteeConsumed: 70000, CommissionTotal: 25000}, totals)

	inviters := func(query string) ([]int, affiliateBoardPage[model.AffiliateInviter]) {
		ok, page := affiliateBoard[affiliateBoardPage[model.AffiliateInviter]](t, ListAffiliateInviters, "/api/affiliate/inviters?"+query)
		require.True(t, ok, query)
		ids := make([]int, len(page.Items))
		for index, item := range page.Items {
			ids[index] = item.Id
		}
		return ids, page
	}
	// The default order is the commission earned; an account without any
	// invitation or setting is not an inviter.
	ids, page := inviters("")
	assert.Equal(t, []int{wide.Id, big.Id, own.Id}, ids)
	assert.Equal(t, 3, page.Total)
	assert.Equal(t, "wide_inviter", page.Items[0].Username)
	assert.Equal(t, 20000, page.Items[0].AffQuota)
	assert.Equal(t, 3, page.Items[0].Affiliate.InviteCount)
	assert.EqualValues(t, 20000, page.Items[0].Affiliate.CommissionTotal)
	assert.EqualValues(t, 50000, page.Items[1].Affiliate.InviteeConsumed)
	assert.EqualValues(t, 5000, page.Items[1].Affiliate.CommissionTotal)
	assert.Equal(t, 10.0, page.Items[1].Affiliate.Ratio)
	require.NotNil(t, page.Items[2].Affiliate.CustomRatio)
	assert.Equal(t, 12.5, *page.Items[2].Affiliate.CustomRatio)
	assert.Zero(t, page.Items[2].Affiliate.InviteCount)

	ids, _ = inviters("sort=consumed")
	assert.Equal(t, []int{big.Id, wide.Id, own.Id}, ids)
	ids, _ = inviters("sort=invites")
	assert.Equal(t, []int{wide.Id, big.Id, own.Id}, ids)
	ids, page = inviters("p=2&page_size=1")
	assert.Equal(t, []int{big.Id}, ids)
	assert.Equal(t, 3, page.Total)

	// The keyword is literal text: "_" and "%" are not wildcards.
	ids, page = inviters("keyword=wide_")
	assert.Equal(t, []int{wide.Id}, ids)
	assert.Equal(t, 1, page.Total)
	ids, _ = inviters("keyword=%25")
	assert.Empty(t, ids)
	ids, _ = inviters("keyword=own-ratio")
	assert.Equal(t, []int{own.Id}, ids)
	ids, _ = inviters("keyword=" + strconv.Itoa(big.Id))
	assert.Equal(t, []int{big.Id}, ids)

	// The inviter's invitees, the highest consumption first, without the
	// deleted account.
	ok, invitees := affiliateBoard[affiliateBoardPage[model.AffiliateInviteeDetail]](t, ListAffiliateInvitees,
		"/api/affiliate/inviters/"+strconv.Itoa(wide.Id)+"/invitees", gin.Param{Key: "id", Value: strconv.Itoa(wide.Id)})
	require.True(t, ok)
	require.Len(t, invitees.Items, 3)
	assert.Equal(t, 3, invitees.Total)
	assert.Equal(t, []string{"wide-a", "wide-late", "wide-b"}, []string{invitees.Items[0].Username, invitees.Items[1].Username, invitees.Items[2].Username})
	assert.True(t, invitees.Items[0].Tracked)
	assert.EqualValues(t, 20000, invitees.Items[0].Commission)
	assert.Equal(t, 20000, invitees.Items[0].UsedQuota)
	assert.Positive(t, invitees.Items[0].SettledAt)
	assert.False(t, invitees.Items[1].Tracked)
	assert.Zero(t, invitees.Items[1].Commission)
	assert.True(t, invitees.Items[2].Tracked)
	assert.Zero(t, invitees.Items[2].Commission)

	ok, _ = affiliateBoard[any](t, ListAffiliateInvitees, "/api/affiliate/inviters/x/invitees", gin.Param{Key: "id", Value: "x"})
	assert.False(t, ok)
}

type affiliateUpdateResponse struct {
	Success bool                    `json:"success"`
	Message string                  `json:"message"`
	Data    model.AffiliateUserInfo `json:"data"`
}

func updateAffiliate(t *testing.T, userID int, body string) affiliateUpdateResponse {
	t.Helper()
	recorder := httptest.NewRecorder()
	c, _ := gin.CreateTestContext(recorder)
	c.Request = httptest.NewRequest(http.MethodPut, "/api/user/"+strconv.Itoa(userID)+"/affiliate", strings.NewReader(body))
	c.Request.Header.Set("Content-Type", "application/json")
	c.Params = gin.Params{{Key: "id", Value: strconv.Itoa(userID)}}
	c.Set("id", 9999)
	c.Set("role", common.RoleRootUser)
	c.Set("username", "root-operator")
	UpdateUserAffiliate(c)
	var response affiliateUpdateResponse
	require.NoError(t, common.Unmarshal(recorder.Body.Bytes(), &response), recorder.Body.String())
	return response
}
