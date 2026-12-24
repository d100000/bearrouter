package service

import (
	"context"
	"errors"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/setting/operation_setting"
)

// membershipHandler does the recurring work around subscriptions: expiry
// reminders, the retention of daily usage and today's sample heat.
type membershipHandler struct{}

func init() { RegisterSystemTaskHandler(membershipHandler{}) }

func (membershipHandler) Type() string            { return model.SystemTaskTypeMembership }
func (membershipHandler) Enabled() bool           { return true }
func (membershipHandler) Interval() time.Duration { return time.Hour }
func (membershipHandler) NewPayload() any         { return nil }

func (membershipHandler) Run(ctx context.Context, task *model.SystemTask, runnerID string) {
	now := common.GetTimestamp()
	reminded, remindErr := remindExpiringSubscriptions(ctx)
	removed, cleanErr := model.CleanupUsage(now)
	var heatErr error
	if operation_setting.GetRankingSetting().Enabled {
		last := ""
		if last, heatErr = model.LastRankingHeatDay(); heatErr == nil && last < model.UsageDay(now) {
			heatErr = GenerateRankingHeat(false)
		}
	}
	status, message := model.SystemTaskStatusSucceeded, ""
	if err := errors.Join(remindErr, cleanErr, heatErr); err != nil {
		status, message = model.SystemTaskStatusFailed, err.Error()
	}
	result := map[string]any{"reminded": reminded, "removed_days": removed}
	if err := model.FinishSystemTask(task.TaskID, runnerID, status, result, message); err != nil {
		common.SysLog(common.LogText("system task %s failed to persist result: %v", task.TaskID, err))
	}
}
