package controller

import (
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/service"
	"github.com/QuantumNous/new-api/setting/operation_setting"
	"github.com/gin-gonic/gin"
)

func GetHolidayConfig(c *gin.Context) {
	common.ApiSuccess(c, operation_setting.GetHolidaySetting())
}

func UpdateHolidayConfig(c *gin.Context) {
	var setting operation_setting.HolidaySetting
	if err := c.ShouldBindJSON(&setting); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if !checkHolidaySetting(c, &setting) {
		return
	}
	if err := saveSetting("holiday_setting", setting); err != nil {
		common.ApiError(c, err)
		return
	}
	common.ApiSuccess(c, nil)
}

// PreviewHolidayConfig returns the year that follows from a setting that is not
// saved yet, so that the page shows every change with the rules of the server.
// It changes nothing, so it is a GET with the setting as JSON in the address.
// All times are wall-clock times of the site.
func PreviewHolidayConfig(c *gin.Context) {
	var setting operation_setting.HolidaySetting
	if err := common.UnmarshalJsonStr(c.Query("setting"), &setting); err != nil {
		common.ApiErrorT(c, "Invalid parameters")
		return
	}
	if !checkHolidaySetting(c, &setting) {
		return
	}
	now := time.Now()
	from := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.Local)
	to := from.AddDate(1, 0, 0)
	slots := []gin.H{}
	for _, theme := range operation_setting.HolidayThemes {
		// A movable holiday can be more than a year away.
		for _, slot := range service.HolidaySlots(theme, setting.Themes[theme], from, to.AddDate(0, 3, 0)) {
			slots = append(slots, holidaySlotView(slot))
		}
	}
	segments := []gin.H{}
	for _, segment := range service.HolidaySegments(setting, now, to.AddDate(0, 3, 0)) {
		segments = append(segments, holidaySlotView(segment))
	}
	common.ApiSuccess(c, gin.H{
		"now": now.Format(service.HolidayTimeLayout), "from": from.Format(service.HolidayTimeLayout), "to": to.Format(service.HolidayTimeLayout),
		"slots": slots, "segments": segments,
	})
}

func holidaySlotView(slot service.HolidaySlot) gin.H {
	return gin.H{
		"theme": slot.Theme, "start": slot.Start.Format(service.HolidayTimeLayout), "end": slot.End.Format(service.HolidayTimeLayout),
	}
}

// checkHolidaySetting answers with the error of a setting that cannot be used,
// and fills the lists that a client left out.
func checkHolidaySetting(c *gin.Context, setting *operation_setting.HolidaySetting) bool {
	if err := service.ValidateHolidaySetting(*setting); err != nil {
		common.ApiError(c, err)
		return false
	}
	if setting.Themes == nil {
		setting.Themes = map[string]operation_setting.HolidayThemeSetting{}
	}
	if setting.Parts == nil {
		setting.Parts = []string{}
	}
	if setting.Areas == nil {
		setting.Areas = []string{}
	}
	return true
}
