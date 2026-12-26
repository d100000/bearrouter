package service

import (
	"testing"
	"time"

	"github.com/QuantumNous/new-api/setting/operation_setting"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func holidayTime(t *testing.T, value string) time.Time {
	t.Helper()
	at, err := time.ParseInLocation(HolidayTimeLayout, value, time.Local)
	require.NoError(t, err)
	return at
}

// holidayYear reads the styles of a stretch as "theme start", in order.
func holidayYear(setting operation_setting.HolidaySetting, from, to time.Time) []string {
	styles := []string{}
	for _, segment := range HolidaySegments(setting, from, to) {
		styles = append(styles, segment.Theme+" "+segment.Start.Format(HolidayTimeLayout))
	}
	return styles
}

func TestHolidaySegmentsFollowTheCalendar(t *testing.T) {
	setting := operation_setting.HolidaySetting{Enabled: true}

	// Valentine's Day starts later than the Spring Festival around it and hands
	// back to it, and so does Diwali inside the days of Halloween.
	assert.Equal(t, []string{
		"christmas 2026-12-25T10:30", "newyear 2026-12-27T00:00", " 2027-01-04T00:00",
		"lunar 2027-01-30T00:00", "valentine 2027-02-12T00:00", "lunar 2027-02-15T00:00", " 2027-02-21T00:00",
		"eid 2027-03-09T00:00", " 2027-03-13T00:00", "easter 2027-03-22T00:00", " 2027-03-29T00:00",
		"midautumn 2027-09-10T00:00", " 2027-09-17T00:00",
		"halloween 2027-10-24T00:00", "diwali 2027-10-27T00:00", "halloween 2027-10-31T00:00", " 2027-11-01T00:00",
		"thanksgiving 2027-11-22T00:00", " 2027-11-29T00:00", "christmas 2027-12-01T00:00",
	}, holidayYear(setting, holidayTime(t, "2026-12-25T10:30"), holidayTime(t, "2027-12-25T00:00")))
}

func TestHolidaySegmentsFollowTheAdministrator(t *testing.T) {
	from, to := holidayTime(t, "2026-12-20T00:00"), holidayTime(t, "2027-01-20T00:00")
	off := map[string]operation_setting.HolidayThemeSetting{"christmas": {Disabled: true}, "newyear": {Disabled: true}, "lunar": {Disabled: true}}
	tests := []struct {
		name     string
		change   func(setting *operation_setting.HolidaySetting)
		expected []string
	}{
		{"all off", func(s *operation_setting.HolidaySetting) { s.Enabled = false }, []string{" 2026-12-20T00:00"}},
		{"disabled themes leave the standard style", func(s *operation_setting.HolidaySetting) { s.Themes = off }, []string{" 2026-12-20T00:00"}},
		{"pinned theme until its time", func(s *operation_setting.HolidaySetting) {
			s.Override = operation_setting.HolidayOverride{Theme: "eid", Until: "2026-12-28T18:00"}
		}, []string{"eid 2026-12-20T00:00", "newyear 2026-12-28T18:00", " 2027-01-04T00:00"}},
		{"pinned standard style", func(s *operation_setting.HolidaySetting) {
			s.Override.Until = "2026-12-21T09:30"
		}, []string{" 2026-12-20T00:00", "christmas 2026-12-21T09:30", "newyear 2026-12-27T00:00", " 2027-01-04T00:00"}},
		{"expired pin", func(s *operation_setting.HolidaySetting) {
			s.Override = operation_setting.HolidayOverride{Theme: "eid", Until: "2026-12-19T00:00"}
		}, []string{"christmas 2026-12-20T00:00", "newyear 2026-12-27T00:00", " 2027-01-04T00:00"}},
		{"own dates across the new year, repeated", func(s *operation_setting.HolidaySetting) {
			s.Themes = map[string]operation_setting.HolidayThemeSetting{
				"christmas": {Start: "2020-12-22T08:15", End: "2021-01-05T00:00", Yearly: true}, "newyear": {Disabled: true},
			}
		}, []string{" 2026-12-20T00:00", "christmas 2026-12-22T08:15", " 2027-01-05T00:00"}},
		{"own dates, once and over", func(s *operation_setting.HolidaySetting) {
			s.Themes = map[string]operation_setting.HolidayThemeSetting{
				"christmas": {Start: "2025-12-22T00:00", End: "2025-12-25T00:00"}, "newyear": {Disabled: true},
			}
		}, []string{" 2026-12-20T00:00"}},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			setting := operation_setting.HolidaySetting{Enabled: true}
			test.change(&setting)
			assert.Equal(t, test.expected, holidayYear(setting, from, to))
		})
	}
}

func TestValidateHolidaySetting(t *testing.T) {
	tests := []struct {
		name   string
		change func(setting *operation_setting.HolidaySetting)
		err    string
	}{
		{"defaults", func(*operation_setting.HolidaySetting) {}, ""},
		{"unknown theme", func(s *operation_setting.HolidaySetting) {
			s.Themes = map[string]operation_setting.HolidayThemeSetting{"summer": {}}
		}, "Invalid parameters"},
		{"unknown area", func(s *operation_setting.HolidaySetting) { s.Areas = []string{"docs"} }, "Invalid parameters"},
		{"unknown pinned theme", func(s *operation_setting.HolidaySetting) {
			s.Override = operation_setting.HolidayOverride{Theme: "summer", Until: "2026-12-28T18:00"}
		}, "Invalid parameters"},
		{"end without a start", func(s *operation_setting.HolidaySetting) {
			s.Themes = map[string]operation_setting.HolidayThemeSetting{"eid": {End: "2026-12-28T18:00"}}
		}, "The end must be after the start"},
		{"end at the start", func(s *operation_setting.HolidaySetting) {
			s.Themes = map[string]operation_setting.HolidayThemeSetting{"eid": {Start: "2026-12-28T18:00", End: "2026-12-28T18:00"}}
		}, "The end must be after the start"},
		{"yearly for more than a year", func(s *operation_setting.HolidaySetting) {
			s.Themes = map[string]operation_setting.HolidayThemeSetting{"eid": {Start: "2026-12-28T18:00", End: "2027-12-28T18:01", Yearly: true}}
		}, "Dates that repeat every year must span less than a year"},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			setting := operation_setting.HolidaySetting{Enabled: true, Amount: "normal", Parts: []string{"fall"}, Areas: []string{"public"}}
			test.change(&setting)
			err := ValidateHolidaySetting(setting)
			if test.err == "" {
				require.NoError(t, err)
				return
			}
			require.EqualError(t, err, test.err)
		})
	}
}

// A page that stays open knows the next styles; visitors get none when the
// themes are off.
func TestGetHolidayStatusListsTheNextStyles(t *testing.T) {
	now := holidayTime(t, "2026-12-25T10:30")
	status := GetHolidayStatus(now)
	require.NotNil(t, status)
	assert.Equal(t, []HolidayChange{
		{"christmas", now.Unix()}, {"newyear", holidayTime(t, "2026-12-27T00:00").Unix()},
		{"", holidayTime(t, "2027-01-04T00:00").Unix()}, {"lunar", holidayTime(t, "2027-01-30T00:00").Unix()},
	}, status.Themes)
	// A site that never saved the switch names its holiday.
	assert.True(t, status.Greeting)
}
