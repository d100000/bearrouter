package model

import (
	"github.com/QuantumNous/new-api/common"
)

const (
	InspectionRunning   = "running"
	InspectionSucceeded = "succeeded"
	InspectionFailed    = "failed"
)

// InspectionFinding is one conclusion of an inspection report.
type InspectionFinding struct {
	Scope  string `json:"scope"`
	Level  string `json:"level"`
	Title  string `json:"title"`
	Detail string `json:"detail"`
	Metric string `json:"metric"`
	Action string `json:"action"`
	Link   string `json:"link"`
}

// InspectionReport is one run of the inspection. It keeps conclusions only:
// no prompt, model output or copy of a log is stored.
type InspectionReport struct {
	Id           int                 `json:"id"`
	Status       string              `json:"status" gorm:"type:varchar(16);not null;default:''"`
	Level        string              `json:"level" gorm:"type:varchar(16);not null;default:''"`
	Trigger      string              `json:"trigger" gorm:"column:trigger_kind;type:varchar(16);not null;default:''"`
	Model        string              `json:"model" gorm:"type:varchar(191);not null;default:''"`
	StartedAt    int64               `json:"started_at" gorm:"bigint;index"`
	FinishedAt   int64               `json:"finished_at" gorm:"bigint"`
	WindowStart  int64               `json:"window_start" gorm:"bigint"`
	WindowEnd    int64               `json:"window_end" gorm:"bigint"`
	Summary      string              `json:"summary" gorm:"type:text"`
	Error        string              `json:"error" gorm:"type:text"`
	Findings     []InspectionFinding `json:"findings,omitempty" gorm:"type:text;serializer:json"`
	FindingCount int                 `json:"finding_count" gorm:"type:int;not null;default:0"`
	SizeBytes    int                 `json:"size_bytes" gorm:"type:int;not null;default:0"`
	Quota        int                 `json:"quota" gorm:"type:int;not null;default:0"`
}

func CreateInspectionReport(report *InspectionReport) error { return DB.Create(report).Error }

func SaveInspectionReport(report *InspectionReport) error { return DB.Save(report).Error }

// ListInspectionReports returns the reports without their findings.
func ListInspectionReports(offset, limit int) ([]InspectionReport, int64, error) {
	var total int64
	if err := DB.Model(&InspectionReport{}).Count(&total).Error; err != nil {
		return nil, 0, err
	}
	reports := []InspectionReport{}
	err := DB.Omit("findings").Order("id desc").Offset(offset).Limit(limit).Find(&reports).Error
	return reports, total, err
}

func GetInspectionReport(id int) (*InspectionReport, error) {
	report := &InspectionReport{}
	err := DB.First(report, id).Error
	return report, err
}

func DeleteInspectionReport(id int) error {
	return DB.Where("status <> ?", InspectionRunning).Delete(&InspectionReport{}, id).Error
}

// LastInspectionReport returns the newest report with the status, or nil.
func LastInspectionReport(status string) (*InspectionReport, error) {
	var reports []InspectionReport
	if err := DB.Omit("findings").Where("status = ?", status).Order("id desc").Limit(1).Find(&reports).Error; err != nil || len(reports) == 0 {
		return nil, err
	}
	return &reports[0], nil
}

// FailStaleInspections closes runs whose process stopped before finishing.
func FailStaleInspections(before int64) error {
	return DB.Model(&InspectionReport{}).Where("status = ? AND started_at < ?", InspectionRunning, before).
		Updates(map[string]any{"status": InspectionFailed, "finished_at": common.GetTimestamp(), "error": "The inspection was interrupted"}).Error
}

// PruneInspectionReports keeps the newest reports.
func PruneInspectionReports(keep int) error {
	var ids []int
	if err := DB.Model(&InspectionReport{}).Order("id desc").Offset(keep).Limit(1000).Pluck("id", &ids).Error; err != nil || len(ids) == 0 {
		return err
	}
	return DB.Where("id IN ?", ids).Delete(&InspectionReport{}).Error
}
