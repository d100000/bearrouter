package operation_setting

import (
	"github.com/QuantumNous/new-api/setting/config"
)

// HolidayThemeSetting is what an administrator changed on one built-in theme.
type HolidayThemeSetting struct {
	Disabled bool `json:"disabled"`
	// Start and End replace the dates of the holiday. They are wall-clock times
	// in the site's time zone, 2006-01-02T15:04, and the end is not included.
	// Both empty, the theme follows its holiday.
	Start string `json:"start"`
	End   string `json:"end"`
	// Yearly repeats the replaced dates every year.
	Yearly bool `json:"yearly"`
}

// HolidayOverride pins one style until a time. An empty theme is the standard
// style; an empty time means that nothing is pinned.
type HolidayOverride struct {
	Theme string `json:"theme"`
	Until string `json:"until"`
}

// HolidaySetting configures the holiday themes. They only decorate the pages.
type HolidaySetting struct {
	Enabled bool `json:"enabled"`
	// Themes holds the changed themes only, by ID.
	Themes   map[string]HolidayThemeSetting `json:"themes"`
	Override HolidayOverride                `json:"override"`
	Amount   string                         `json:"amount"`
	Parts    []string                       `json:"parts"`
	Areas    []string                       `json:"areas"`
	// Greeting writes the wish of the holiday below the site name, so that a
	// visitor can tell which holiday the decoration belongs to.
	Greeting bool `json:"greeting"`
}

var (
	// HolidayThemes are the built-in themes, in the order of the year from
	// December on. The first one wins when two slots of the same length start
	// at the same time.
	HolidayThemes = []string{
		"christmas", "newyear", "lunar", "valentine", "lantern", "womensday", "eid", "stpatrick", "nowruz", "holi",
		"easter", "earthday", "labourday", "mothersday", "childrensday", "dragonboat", "fathersday", "solstice",
		"tanabata", "qixi", "midautumn", "teachersday", "halloween", "diwali", "dayofdead", "thanksgiving",
	}
	// HolidayAmounts are the choices for how much falls.
	HolidayAmounts = []string{"few", "normal", "many"}
	// HolidayParts are the parts of a theme that can be turned off.
	HolidayParts = []string{"fall", "pile", "corner"}
	// HolidayAreas are the parts of the site that can show a theme.
	HolidayAreas = []string{"public", "auth", "console", "admin"}
)

var holidaySetting = HolidaySetting{
	Enabled: true, Themes: map[string]HolidayThemeSetting{}, Amount: "normal",
	Parts: []string{"fall", "pile", "corner"}, Areas: []string{"public", "auth", "console"},
	Greeting: true,
}

func init() {
	config.GlobalConfig.Register("holiday_setting", &holidaySetting)
}

// GetHolidaySetting returns a copy that an option reload cannot change.
func GetHolidaySetting() HolidaySetting {
	return config.Snapshot[HolidaySetting](config.GlobalConfig, "holiday_setting")
}
