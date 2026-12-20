package console_setting

import (
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
)

func TestGlobalNotificationsValidationAndExpiry(t *testing.T) {
	for name, tc := range map[string]struct {
		value string
		valid bool
	}{
		"banner with a period":  {`[{"id":1,"title":"Maintenance","content":"Restart at 23:00","type":"warning","display":"banner","startAt":"2026-12-20T00:00:00Z","endAt":"2026-12-21T00:00:00Z"}]`, true},
		"popup without period":  {`[{"id":2,"content":"New terms","display":"popup"}]`, true},
		"not a list":            {`{"content":"x"}`, false},
		"blank content":         {`[{"content":"   "}]`, false},
		"unknown type":          {`[{"content":"x","type":"alert"}]`, false},
		"unknown display":       {`[{"content":"x","display":"toast"}]`, false},
		"malformed time":        {`[{"content":"x","startAt":"tomorrow"}]`, false},
		"ends before it starts": {`[{"content":"x","startAt":"2026-12-21T00:00:00Z","endAt":"2026-12-20T00:00:00Z"}]`, false},
	} {
		t.Run(name, func(t *testing.T) {
			err := ValidateConsoleSettings(tc.value, "GlobalNotifications")
			if tc.valid {
				assert.NoError(t, err)
			} else {
				assert.Error(t, err)
			}
		})
	}

	original := consoleSetting.GlobalNotifications
	t.Cleanup(func() { consoleSetting.GlobalNotifications = original })
	past := time.Now().Add(-time.Hour).Format(time.RFC3339)
	future := time.Now().Add(time.Hour).Format(time.RFC3339)
	consoleSetting.GlobalNotifications = `[{"id":1,"content":"ended","endAt":"` + past + `"},{"id":2,"content":"running","endAt":"` + future + `"},{"id":3,"content":"scheduled","startAt":"` + future + `"}]`

	active := GetGlobalNotifications()
	require.Len(t, active, 2, "an ended notification is no longer served")
	assert.Equal(t, "running", active[0]["content"])
	assert.Equal(t, "scheduled", active[1]["content"], "the page applies the start time")
}
