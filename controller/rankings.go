package controller

import (
	"math"
	"net/http"
	"slices"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
)

// maxRankingHeat keeps the sum of many models and days inside an int64.
const maxRankingHeat = 1_000_000_000_000_000

// GetRankingConfig returns how the sample heat of the rankings is generated.
func GetRankingConfig(c *gin.Context) {
	day, err := model.LastRankingHeatDay()
	if err != nil {
		common.ApiError(c, err)
		return
	}
	setting := operation_setting.GetRankingSetting()
	common.ApiSuccess(c, gin.H{"enabled": setting.Enabled, "models": setting.Models, "disclose": setting.Disclose, "last_generated_day": day})
}

func UpdateRankingConfig(c *gin.Context) {
	var setting operation_setting.RankingSetting
	if err := c.ShouldBindJSON(&setting); err != nil || len(setting.Models) > 200 {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	names := make([]string, 0, len(setting.Models))
	for _, item := range setting.Models {
		if item.Model == "" || len(item.Model) > 191 || slices.Contains(names, item.Model) {
			common.ApiErrorT(c, "Each model can only be listed once")
			return
		}
		if item.BaseHeat < 0 || item.BaseHeat > maxRankingHeat || math.Abs(item.GrowthPct) > 90 || item.VolatilityPct < 0 || item.VolatilityPct > 100 {
			common.ApiErrorT(c, "Heat, growth or volatility is out of range")
			return
		}
		names = append(names, item.Model)
	}
	if setting.Models == nil {
		setting.Models = []operation_setting.RankingHeatModel{}
	}
	if err := saveSetting("ranking_setting", setting); err != nil {
		common.ApiError(c, err)
		return
	}
	service.ClearRankingsCache()
	common.ApiSuccess(c, nil)
}

// GenerateRankingHeat creates the sample heat of the last 60 days again.
func GenerateRankingHeat(c *gin.Context) {
	if len(operation_setting.GetRankingSetting().Models) == 0 {
		common.ApiErrorT(c, "Add at least one model first")
		return
	}
	if err := service.GenerateRankingHeat(true); err != nil {
		common.ApiError(c, err)
		return
	}
	GetRankingConfig(c)
}

func GetRankings(c *gin.Context) {
	result, err := service.GetRankingsSnapshot(c.DefaultQuery("period", "week"))
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{
			"success": false,
			"message": err.Error(),
		})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data":    result,
	})
}
