package operation_setting

import (
	"testing"

	"github.com/stretchr/testify/require"
)

func TestValidateLogRetentionMonths(t *testing.T) {
	for _, value := range []string{"0", "3", "120"} {
		require.NoError(t, ValidateLogRetentionMonths(value), value)
	}
	for _, value := range []string{"-1", "121", "", "1.5", "three"} {
		require.Error(t, ValidateLogRetentionMonths(value), value)
	}
	require.Equal(t, 3, GetLogSetting().RetentionMonths)
}
