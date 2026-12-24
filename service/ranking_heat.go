package service

import (
	"cmp"
	"hash/fnv"
	"math"
	"slices"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

// rankingHeatDays is how many past days get sample heat, enough to compare a
// month with the one before.
const rankingHeatDays = 60

// hourlyHeat spreads the heat of a day over its hours.
var hourlyHeat = [24]int64{3, 2, 1, 1, 1, 1, 2, 3, 5, 6, 6, 5, 4, 5, 6, 6, 6, 5, 4, 5, 6, 6, 6, 5}

// GenerateRankingHeat creates the sample heat of the last days. Days that have
// heat keep it unless everything is replaced.
func GenerateRankingHeat(replace bool) error {
	setting := operation_setting.GetRankingSetting()
	now := common.GetTimestamp()
	rows := make([]model.RankingHeat, 0, len(setting.Models)*rankingHeatDays)
	for daysAgo := rankingHeatDays - 1; daysAgo >= 0; daysAgo-- {
		day := model.UsageDay(model.UsageDayStart(now, daysAgo))
		for _, item := range setting.Models {
			rows = append(rows, model.RankingHeat{Day: day, ModelName: item.Model, Heat: sampleHeat(item, day, daysAgo)})
		}
	}
	var err error
	if replace {
		err = model.ReplaceRankingHeats(rows)
	} else {
		err = model.SaveRankingHeats(rows)
	}
	if err != nil {
		return err
	}
	ClearRankingsCache()
	return nil
}

// sampleHeat is the base heat, reached today after growing by GrowthPct every
// 30 days, moved by up to VolatilityPct. The same day always gets the same value.
func sampleHeat(item operation_setting.RankingHeatModel, day string, daysAgo int) int64 {
	hash := fnv.New64a()
	hash.Write([]byte(day + "\x00" + item.Model))
	noise := float64(hash.Sum64()%2001)/1000 - 1
	growth := math.Pow(1+item.GrowthPct/100, -float64(daysAgo)/30)
	return max(int64(float64(item.BaseHeat)*growth*(1+noise*item.VolatilityPct/100)), 0)
}

// ClearRankingsCache makes the next visit read the rankings again.
func ClearRankingsCache() {
	rankingCacheMu.Lock()
	defer rankingCacheMu.Unlock()
	rankingCache = map[string]rankingCacheItem{}
}

// rankingHeat returns the sample heat of a time range as ranking totals and
// buckets, or nothing while it is off. A bucketSize of 0 returns totals only.
func rankingHeat(startTime, endTime, bucketSize int64) ([]model.RankingQuotaTotal, []model.RankingQuotaBucket, error) {
	setting := operation_setting.GetRankingSetting()
	if !setting.Enabled {
		return nil, nil, nil
	}
	rows, err := model.GetRankingHeats(model.UsageDay(startTime), model.UsageDay(endTime))
	if err != nil {
		return nil, nil, err
	}
	shares := int64(0)
	for _, share := range hourlyHeat {
		shares += share
	}
	type bucketKey struct {
		model  string
		bucket int64
	}
	totals, buckets := map[string]int64{}, map[bucketKey]int64{}
	for _, row := range rows {
		if !slices.ContainsFunc(setting.Models, func(item operation_setting.RankingHeatModel) bool { return item.Model == row.ModelName }) {
			continue
		}
		day, err := time.ParseInLocation(time.DateOnly, row.Day, time.Local)
		if err != nil {
			continue
		}
		for hour, share := range hourlyHeat {
			at := day.Add(time.Duration(hour) * time.Hour).Unix()
			if at < startTime || at > endTime {
				continue
			}
			heat := row.Heat / shares * share
			totals[row.ModelName] += heat
			if bucketSize > 0 {
				buckets[bucketKey{row.ModelName, at / bucketSize * bucketSize}] += heat
			}
		}
	}
	totalRows := make([]model.RankingQuotaTotal, 0, len(totals))
	for name, heat := range totals {
		totalRows = append(totalRows, model.RankingQuotaTotal{ModelName: name, TotalTokens: heat})
	}
	bucketRows := make([]model.RankingQuotaBucket, 0, len(buckets))
	for key, heat := range buckets {
		bucketRows = append(bucketRows, model.RankingQuotaBucket{ModelName: key.model, Bucket: key.bucket, Tokens: heat})
	}
	return totalRows, bucketRows, nil
}

// mergeRankingTotals adds sample heat to real usage, the highest first.
func mergeRankingTotals(real, sample []model.RankingQuotaTotal) []model.RankingQuotaTotal {
	position := make(map[string]int, len(real)+len(sample))
	merged := make([]model.RankingQuotaTotal, 0, len(real)+len(sample))
	for _, row := range slices.Concat(real, sample) {
		index, ok := position[row.ModelName]
		if !ok {
			position[row.ModelName] = len(merged)
			merged = append(merged, row)
			continue
		}
		merged[index].TotalTokens += row.TotalTokens
	}
	merged = slices.DeleteFunc(merged, func(row model.RankingQuotaTotal) bool { return row.TotalTokens <= 0 })
	slices.SortFunc(merged, func(a, b model.RankingQuotaTotal) int {
		return cmp.Or(cmp.Compare(b.TotalTokens, a.TotalTokens), cmp.Compare(a.ModelName, b.ModelName))
	})
	return merged
}
