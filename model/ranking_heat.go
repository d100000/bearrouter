package model

import (
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

// RankingHeat is the sample heat of one model on one day. It exists only to
// fill the public rankings and is never mixed with the request log.
type RankingHeat struct {
	Id        int    `json:"-"`
	Day       string `json:"day" gorm:"type:varchar(10);uniqueIndex:idx_ranking_heat,priority:1"`
	ModelName string `json:"model" gorm:"type:varchar(191);uniqueIndex:idx_ranking_heat,priority:2"`
	Heat      int64  `json:"heat" gorm:"type:bigint;not null;default:0"`
}

// SaveRankingHeats adds the heat of new days. A day that already has heat
// keeps it, so that published rankings do not change afterwards.
func SaveRankingHeats(rows []RankingHeat) error {
	if len(rows) == 0 {
		return nil
	}
	return DB.Clauses(clause.OnConflict{DoNothing: true}).CreateInBatches(&rows, 200).Error
}

// ReplaceRankingHeats regenerates every day of the given models.
func ReplaceRankingHeats(rows []RankingHeat) error {
	return DB.Transaction(func(tx *gorm.DB) error {
		if err := tx.Where("1 = 1").Delete(&RankingHeat{}).Error; err != nil {
			return err
		}
		if len(rows) == 0 {
			return nil
		}
		return tx.CreateInBatches(&rows, 200).Error
	})
}

// GetRankingHeats returns the heat of the days from fromDay to toDay.
func GetRankingHeats(fromDay, toDay string) ([]RankingHeat, error) {
	var rows []RankingHeat
	err := DB.Where("day >= ? AND day <= ?", fromDay, toDay).Order("day asc, id asc").Find(&rows).Error
	return rows, err
}

// LastRankingHeatDay returns the newest day with heat, or "".
func LastRankingHeatDay() (string, error) {
	var row []RankingHeat
	err := DB.Order("day desc").Limit(1).Find(&row).Error
	if err != nil || len(row) == 0 {
		return "", err
	}
	return row[0].Day, nil
}
