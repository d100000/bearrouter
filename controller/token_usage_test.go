package controller

import (
	"net/http"
	"strings"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/model"
	"github.com/stretchr/testify/require"
)

func TestGetTokensUsageLeavesOutOtherUsersKeys(t *testing.T) {
	db := setupTokenControllerTestDB(t)
	require.NoError(t, db.AutoMigrate(&model.TokenUsageDay{}, &model.Log{}))
	own := seedToken(t, db, 1, "own", "own-key")
	other := seedToken(t, db, 2, "other", "other-key")
	today := model.UsageDay(time.Now().Unix())
	require.NoError(t, db.Create(&[]model.TokenUsageDay{
		{TokenId: own.Id, UserId: 1, Day: today, Requests: 1, Quota: 40},
		{TokenId: other.Id, UserId: 2, Day: today, Requests: 1, Quota: 90},
	}).Error)

	ctx, recorder := newAuthenticatedContext(t, http.MethodGet, "/api/token/usage?ids=1,2,x", nil, 1)
	GetTokensUsage(ctx)
	response := decodeAPIResponse(t, recorder)
	require.True(t, response.Success, response.Message)
	require.JSONEq(t, `[{"token_id":1,"rpm":0,"quota_today":40,"quota_30d":40}]`, string(response.Data))

	ctx, recorder = newAuthenticatedContext(t, http.MethodGet, "/api/token/usage?ids="+strings.Repeat("1,", maxTokenUsageIds)+"1", nil, 1)
	GetTokensUsage(ctx)
	require.False(t, decodeAPIResponse(t, recorder).Success)
}
