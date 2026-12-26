package model

import (
	"context"
	"testing"

	"github.com/QuantumNous/new-api/common"
	"github.com/stretchr/testify/require"
)

func runTokenUsageTest(t *testing.T, test func(t *testing.T)) {
	runPurchaseTest(t, func(t *testing.T) {
		require.NoError(t, DB.Migrator().DropTable(&Token{}))
		require.NoError(t, DB.AutoMigrate(&Token{}))
		t.Cleanup(func() { _ = DB.Migrator().DropTable(&Token{}) })
		require.NoError(t, FlushUsage())
		require.NoError(t, DB.Where("1 = 1").Delete(&TokenUsageDay{}).Error)
		for _, token := range []Token{{Id: 1, UserId: 5, Key: "own-a"}, {Id: 2, UserId: 5, Key: "own-b"}, {Id: 3, UserId: 6, Key: "other"}} {
			require.NoError(t, DB.Create(&token).Error)
		}
		test(t)
	})
}

func TestTokenUsageCountsOwnKeysOnly(t *testing.T) {
	runTokenUsageTest(t, func(t *testing.T) {
		now := common.GetTimestamp()
		record := func(tokenId, userId, daysAgo int, requests, quota int64) {
			at := now
			if daysAgo > 0 {
				at = UsageDayStart(now, daysAgo) + 60
			}
			RecordUsage(UsageRecord{At: at, UserId: userId, TokenId: tokenId, Source: "wallet", ModelName: "m", Requests: requests, Quota: quota})
		}
		record(1, 5, 0, 1, 100)
		record(1, 5, 0, 0, -30) // a later correction of the same request
		record(1, 5, 29, 1, 7)
		record(1, 5, 30, 1, 1000) // out of the 30 days
		record(3, 6, 0, 1, 500)
		require.NoError(t, FlushUsage())
		record(1, 5, 0, 1, 5) // added to the stored day
		require.NoError(t, FlushUsage())

		for _, row := range []Log{
			{UserId: 5, TokenId: 1, Type: LogTypeConsume, CreatedAt: now - 5},
			{UserId: 5, TokenId: 1, Type: LogTypeConsume, CreatedAt: now - 300},
			{UserId: 5, TokenId: 1, Type: LogTypeError, CreatedAt: now - 5},
			{UserId: 6, TokenId: 3, Type: LogTypeConsume, CreatedAt: now - 5},
		} {
			require.NoError(t, LOG_DB.Create(&row).Error)
		}

		usage, err := GetTokenUsage(5, []int{1, 2, 3})
		require.NoError(t, err)
		require.Equal(t, []TokenUsage{{TokenId: 1, Rpm: 1, QuotaToday: 75, Quota30d: 82}, {TokenId: 2}}, usage)

		require.NoError(t, cleanupTokenUsage(now+10*24*3600))
		var left int64
		require.NoError(t, DB.Model(&TokenUsageDay{}).Where("token_id = 1").Count(&left).Error)
		require.EqualValues(t, 1, left)
	})
}

func TestTokenUsageBackfillRunsOnce(t *testing.T) {
	runTokenUsageTest(t, func(t *testing.T) {
		now := common.GetTimestamp()
		yesterday := UsageDayStart(now, 1) + 60
		for _, row := range []Log{
			{UserId: 5, TokenId: 1, Type: LogTypeConsume, CreatedAt: yesterday, Quota: 100},
			{UserId: 5, TokenId: 1, Type: LogTypeRefund, CreatedAt: yesterday, Quota: 40},
			{UserId: 5, TokenId: 1, Type: LogTypeError, CreatedAt: yesterday, Quota: 9},
			{UserId: 5, TokenId: 1, Type: LogTypeConsume, CreatedAt: now + 5, Quota: 1000}, // counted as it comes
			{UserId: 5, TokenId: 1, Type: LogTypeConsume, CreatedAt: UsageDayStart(now, 30) + 60, Quota: 1000},
		} {
			require.NoError(t, LOG_DB.Create(&row).Error)
		}
		for range 2 {
			require.NoError(t, backfillTokenUsage(now))
			usage, err := GetTokenUsage(5, []int{1})
			require.NoError(t, err)
			require.Len(t, usage, 1)
			require.EqualValues(t, 60, usage[0].Quota30d)
			require.Zero(t, usage[0].QuotaToday)
		}
	})
}

func TestDeleteRequestLogsBeforeKeepsOtherLogs(t *testing.T) {
	runTokenUsageTest(t, func(t *testing.T) {
		for _, logType := range []int{LogTypeConsume, LogTypeError, LogTypeRefund, LogTypeTopup, LogTypeManage, LogTypeSystem, LogTypeLogin} {
			for _, at := range []int64{10, 20, 100} {
				require.NoError(t, LOG_DB.Create(&Log{UserId: 5, TokenId: 1, Type: logType, CreatedAt: at}).Error)
			}
		}
		deleted, err := DeleteRequestLogsBefore(context.Background(), 100, 4)
		require.NoError(t, err)
		require.EqualValues(t, 6, deleted)
		var requests, others int64
		require.NoError(t, LOG_DB.Model(&Log{}).Where("type IN ?", requestLogTypes).Count(&requests).Error)
		require.NoError(t, LOG_DB.Model(&Log{}).Where("type NOT IN ?", requestLogTypes).Count(&others).Error)
		require.EqualValues(t, 3, requests)
		require.EqualValues(t, 12, others)
	})
}

func TestLogFilterByTokenId(t *testing.T) {
	runTokenUsageTest(t, func(t *testing.T) {
		for _, row := range []Log{
			{UserId: 5, TokenId: 1, TokenName: "app", Type: LogTypeConsume, CreatedAt: 10, Quota: 3},
			{UserId: 5, TokenId: 2, TokenName: "app", Type: LogTypeConsume, CreatedAt: 10, Quota: 5},
			{UserId: 6, TokenId: 3, TokenName: "app", Type: LogTypeConsume, CreatedAt: 10, Quota: 7},
		} {
			require.NoError(t, LOG_DB.Create(&row).Error)
		}
		stat, err := SumUserUsedQuota(5, LogFilter{TokenId: 1})
		require.NoError(t, err)
		require.EqualValues(t, 3, stat.Quota)
		stat, err = SumUserUsedQuota(5, LogFilter{TokenId: 3})
		require.NoError(t, err)
		require.Zero(t, stat.Quota)
		stat, err = SumUsedQuota(LogFilter{TokenName: "app"})
		require.NoError(t, err)
		require.EqualValues(t, 15, stat.Quota)
	})
}
