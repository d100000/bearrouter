package service

import (
	"slices"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

// HolidayTimeLayout is a wall-clock time in the site's time zone.
const HolidayTimeLayout = "2006-01-02T15:04"

// HolidaySlot is a stretch of time that belongs to a theme; an empty theme is
// the standard style. The end is not included.
type HolidaySlot struct {
	Theme string
	Start time.Time
	End   time.Time
}

// movableHolidays are the days that follow the moon. The islamic dates are
// those of Umm al-Qura; Eid, Diwali and Holi can differ by a day between
// regions. The Lantern Festival has no row: it is 14 days after "lunar".
var movableHolidays = map[string][]string{
	"lunar": {
		"2026-02-17", "2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03",
		"2031-01-23", "2032-02-11", "2033-01-31", "2034-02-19", "2035-02-08",
	},
	"eid": {
		"2026-03-20", "2027-03-09", "2028-02-26", "2029-02-14", "2030-02-04", "2031-01-24",
		"2032-01-14", "2033-01-03", "2033-12-23", "2034-12-12", "2035-12-01",
	},
	"midautumn": {
		"2026-09-25", "2027-09-15", "2028-10-03", "2029-09-22", "2030-09-12",
		"2031-10-01", "2032-09-19", "2033-09-08", "2034-09-27", "2035-09-16",
	},
	"diwali": {
		"2026-11-08", "2027-10-29", "2028-10-17", "2029-11-05", "2030-10-26",
		"2031-11-14", "2032-11-02", "2033-10-22", "2034-11-10", "2035-10-30",
	},
	// The day of colours as India's public holiday has it, the day after the
	// fire of the full moon.
	"holi": {
		"2026-03-04", "2027-03-23", "2028-03-11", "2029-03-01", "2030-03-20",
		"2031-03-09", "2032-03-27", "2033-03-16", "2034-03-05", "2035-03-24",
	},
	"dragonboat": {
		"2026-06-19", "2027-06-09", "2028-05-28", "2029-06-16", "2030-06-05",
		"2031-06-24", "2032-06-12", "2033-06-01", "2034-06-20", "2035-06-10",
	},
	"qixi": {
		"2026-08-19", "2027-08-08", "2028-08-26", "2029-08-16", "2030-08-05",
		"2031-08-24", "2032-08-12", "2033-08-01", "2034-08-20", "2035-08-10",
	},
}

// fixedHolidays are the days with the same date every year.
var fixedHolidays = map[string]struct {
	month time.Month
	day   int
}{
	"christmas": {time.December, 25}, "newyear": {time.January, 1}, "valentine": {time.February, 14},
	"womensday": {time.March, 8}, "stpatrick": {time.March, 17}, "nowruz": {time.March, 20},
	"earthday": {time.April, 22}, "labourday": {time.May, 1}, "childrensday": {time.June, 1},
	"solstice": {time.June, 21}, "tanabata": {time.July, 7}, "teachersday": {time.October, 5},
	"halloween": {time.October, 31}, "dayofdead": {time.November, 2},
}

// weekdayHolidays are the days that fall on a weekday of a month, such as the
// second Sunday of May.
var weekdayHolidays = map[string]struct {
	month   time.Month
	weekday time.Weekday
	nth     int
}{
	"mothersday": {time.May, time.Sunday, 2}, "fathersday": {time.June, time.Sunday, 3},
	"thanksgiving": {time.November, time.Thursday, 4},
}

// holidaySpans are the days before and after a holiday that belong to it.
// The large holidays last for days; the others take the day itself and at
// most two days before it, so that the site does not change its style all
// the time.
var holidaySpans = map[string]struct{ before, after int }{
	"christmas": {24, 1}, "newyear": {5, 2}, "lunar": {7, 14}, "valentine": {2, 0}, "eid": {0, 3},
	"easter": {6, 0}, "midautumn": {5, 1}, "halloween": {7, 0}, "diwali": {2, 1}, "thanksgiving": {3, 3},
	"lantern": {1, 0}, "womensday": {1, 0}, "stpatrick": {1, 0}, "nowruz": {0, 1}, "holi": {1, 0},
	"earthday": {2, 0}, "labourday": {0, 0}, "mothersday": {2, 0}, "childrensday": {1, 0}, "dragonboat": {2, 0},
	"fathersday": {2, 0}, "solstice": {0, 0}, "tanabata": {1, 0}, "qixi": {1, 0}, "teachersday": {0, 0},
	"dayofdead": {1, 0},
}

// holidayIn returns the days of a holiday in one year: usually one, none when
// the table does not reach that year.
func holidayIn(theme string, year int) []time.Time {
	day := func(month time.Month, day int) []time.Time {
		return []time.Time{time.Date(year, month, day, 0, 0, 0, 0, time.Local)}
	}
	if fixed, ok := fixedHolidays[theme]; ok {
		return day(fixed.month, fixed.day)
	}
	if rule, ok := weekdayHolidays[theme]; ok {
		first := time.Date(year, rule.month, 1, 0, 0, 0, 0, time.Local).Weekday()
		return day(rule.month, 1+int(rule.weekday-first+7)%7+7*(rule.nth-1))
	}
	if theme == "easter" {
		return day(easter(year))
	}
	// The first full moon of the lunar year, on its fifteenth day.
	table, later := theme, 0
	if theme == "lantern" {
		table, later = "lunar", 14
	}
	days := []time.Time{}
	for _, date := range movableHolidays[table] {
		at, err := time.ParseInLocation(time.DateOnly, date, time.Local)
		if err != nil {
			continue
		}
		if at = at.AddDate(0, 0, later); at.Year() == year {
			days = append(days, at)
		}
	}
	return days
}

// easter is the western date, by the anonymous Gregorian algorithm.
func easter(year int) (time.Month, int) {
	a, b, c := year%19, year/100, year%100
	h := (19*a + b - b/4 - (b-(b+8)/25+1)/3 + 15) % 30
	l := (32 + 2*(b%4) + 2*(c/4) - h - c%4) % 7
	n := h + l - 7*((a+11*h+22*l)/451) + 114
	return time.Month(n / 31), n%31 + 1
}

// HolidaySlots lists when a theme is due between two times, in order. Dates
// that cannot be read give no slot.
func HolidaySlots(theme string, setting operation_setting.HolidayThemeSetting, from, to time.Time) []HolidaySlot {
	slots := []HolidaySlot{}
	add := func(start, end time.Time) {
		if start.Before(to) && end.After(from) {
			slots = append(slots, HolidaySlot{Theme: theme, Start: start, End: end})
		}
	}
	if setting.Start == "" && setting.End == "" {
		span := holidaySpans[theme]
		for year := from.Year() - 1; year <= to.Year()+1; year++ {
			for _, day := range holidayIn(theme, year) {
				add(day.AddDate(0, 0, -span.before), day.AddDate(0, 0, span.after+1))
			}
		}
		return slots
	}
	start, startErr := time.ParseInLocation(HolidayTimeLayout, setting.Start, time.Local)
	end, endErr := time.ParseInLocation(HolidayTimeLayout, setting.End, time.Local)
	if startErr != nil || endErr != nil || !end.After(start) {
		return slots
	}
	if !setting.Yearly {
		add(start, end)
		return slots
	}
	for year := from.Year() - 1; year <= to.Year()+1; year++ {
		add(start.AddDate(year-start.Year(), 0, 0), end.AddDate(year-start.Year(), 0, 0))
	}
	return slots
}

// HolidaySegments says which style the site has between two times, without
// gaps: the pinned style first, then the shortest slot of that time, then the
// standard style. A holiday of a day or two inside the weeks of a large one
// is seen that way, and the large one comes back after it. Of two slots of
// the same length the one that started later wins.
func HolidaySegments(setting operation_setting.HolidaySetting, from, to time.Time) []HolidaySlot {
	slots := []HolidaySlot{}
	var pinned time.Time
	if setting.Enabled {
		for _, theme := range operation_setting.HolidayThemes {
			if own := setting.Themes[theme]; !own.Disabled {
				slots = append(slots, HolidaySlots(theme, own, from, to)...)
			}
		}
		if until, err := time.ParseInLocation(HolidayTimeLayout, setting.Override.Until, time.Local); err == nil {
			pinned = until
		}
	}
	// The style can only change where a slot starts or ends.
	changes := []time.Time{from, pinned}
	for _, slot := range slots {
		changes = append(changes, slot.Start, slot.End)
	}
	slices.SortFunc(changes, time.Time.Compare)

	segments := []HolidaySlot{}
	for _, at := range changes {
		if at.Before(from) || !at.Before(to) {
			continue
		}
		theme := ""
		if at.Before(pinned) {
			theme = setting.Override.Theme
		} else {
			var shown *HolidaySlot
			for i := range slots {
				slot := &slots[i]
				if slot.Start.After(at) || !slot.End.After(at) {
					continue
				}
				length := slot.End.Sub(slot.Start)
				if shown == nil || length < shown.End.Sub(shown.Start) ||
					(length == shown.End.Sub(shown.Start) && slot.Start.After(shown.Start)) {
					shown = slot
				}
			}
			if shown != nil {
				theme = shown.Theme
			}
		}
		if last := len(segments) - 1; last < 0 || segments[last].Theme != theme {
			if last >= 0 {
				segments[last].End = at
			}
			segments = append(segments, HolidaySlot{Theme: theme, Start: at, End: to})
		}
	}
	return segments
}

// HolidayStatus is what the pages need to show the right style, also while
// they stay open across a change. It is nil when the themes are off.
type HolidayStatus struct {
	Amount string   `json:"amount"`
	Parts  []string `json:"parts"`
	Areas  []string `json:"areas"`
	// Greeting is whether the pages write the wish of the holiday.
	Greeting bool            `json:"greeting"`
	Themes   []HolidayChange `json:"themes"`
}

// HolidayChange starts a style at a time in Unix seconds.
type HolidayChange struct {
	Theme string `json:"theme"`
	At    int64  `json:"at"`
}

// holidayChanges is how many styles a page knows ahead, the current included.
// March can hold six holidays, each followed by the standard style.
const holidayChanges = 8

// GetHolidayStatus lists the style of now and the next ones.
func GetHolidayStatus(now time.Time) *HolidayStatus {
	setting := operation_setting.GetHolidaySetting()
	if !setting.Enabled {
		return nil
	}
	status := &HolidayStatus{
		Amount: setting.Amount, Parts: setting.Parts, Areas: setting.Areas, Greeting: setting.Greeting, Themes: []HolidayChange{},
	}
	for _, segment := range HolidaySegments(setting, now, now.AddDate(1, 0, 0)) {
		if len(status.Themes) == holidayChanges {
			break
		}
		status.Themes = append(status.Themes, HolidayChange{Theme: segment.Theme, At: segment.Start.Unix()})
	}
	return status
}

// ValidateHolidaySetting checks what an administrator entered.
func ValidateHolidaySetting(setting operation_setting.HolidaySetting) error {
	known := func(values, allowed []string) bool {
		return !slices.ContainsFunc(values, func(value string) bool { return !slices.Contains(allowed, value) })
	}
	if !slices.Contains(operation_setting.HolidayAmounts, setting.Amount) ||
		!known(setting.Parts, operation_setting.HolidayParts) || !known(setting.Areas, operation_setting.HolidayAreas) {
		return common.NewMessage("Invalid parameters")
	}
	for theme, own := range setting.Themes {
		if !slices.Contains(operation_setting.HolidayThemes, theme) {
			return common.NewMessage("Invalid parameters")
		}
		if own.Start == "" && own.End == "" {
			continue
		}
		start, startErr := time.ParseInLocation(HolidayTimeLayout, own.Start, time.Local)
		end, endErr := time.ParseInLocation(HolidayTimeLayout, own.End, time.Local)
		if startErr != nil || endErr != nil || !end.After(start) {
			return common.NewMessage("The end must be after the start")
		}
		if own.Yearly && end.After(start.AddDate(1, 0, 0)) {
			return common.NewMessage("Dates that repeat every year must span less than a year")
		}
	}
	if override := setting.Override; override.Until != "" {
		if _, err := time.ParseInLocation(HolidayTimeLayout, override.Until, time.Local); err != nil {
			return common.NewMessage("Invalid parameters")
		}
		if override.Theme != "" && !slices.Contains(operation_setting.HolidayThemes, override.Theme) {
			return common.NewMessage("Invalid parameters")
		}
	}
	return nil
}
