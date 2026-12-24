package service

import (
	"context"
	"fmt"
	"net/http"
	"slices"
	"strconv"
	"sync"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/types"
	"github.com/gin-gonic/gin"
	"github.com/go-redis/redis/v8"
)

const (
	rpmWindow = time.Minute
	// A slot of a node that died is freed after this time. No request of the
	// gateway is expected to run longer.
	concurrencyLease = 30 * time.Minute
)

// subscriptionSlots counts the running and recent requests of each user. All
// API keys of a user share the limits of the plan.
type subscriptionSlots struct {
	sync.Mutex
	users map[int]*userSlots
}

type userSlots struct {
	active int
	recent []time.Time
}

var localSlots = subscriptionSlots{users: map[int]*userSlots{}}

// acquireSlotScript admits a request when the user is below both limits.
// KEYS: running requests, requests of the last minute (sorted sets by time).
// ARGV: now ms, lease ms, window ms, max concurrency, max rpm, request ID.
// It returns {admitted, running, ms until a minute slot frees}.
var acquireSlotScript = redis.NewScript(`
local now = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - tonumber(ARGV[2]))
redis.call('ZREMRANGEBYSCORE', KEYS[2], '-inf', now - tonumber(ARGV[3]))
local running = redis.call('ZCARD', KEYS[1])
local maxRunning = tonumber(ARGV[4])
local maxRpm = tonumber(ARGV[5])
if maxRunning > 0 and running >= maxRunning then
  return {0, running, 1000}
end
if maxRpm > 0 and redis.call('ZCARD', KEYS[2]) >= maxRpm then
  local oldest = redis.call('ZRANGE', KEYS[2], 0, 0, 'WITHSCORES')
  return {0, running, tonumber(oldest[2]) + tonumber(ARGV[3]) - now}
end
redis.call('ZADD', KEYS[1], now, ARGV[6])
redis.call('ZADD', KEYS[2], now, ARGV[6])
redis.call('PEXPIRE', KEYS[1], ARGV[2])
redis.call('PEXPIRE', KEYS[2], ARGV[3])
return {1, running + 1, 0}
`)

// AcquireSubscriptionSlot admits a request within the concurrency and
// per-minute limits of the user's plan. The caller must release the slot when
// the request ends. Users without a subscription have no plan limits.
func AcquireSubscriptionSlot(c *gin.Context, userId int) (release func(), apiErr *types.NewAPIError) {
	release = func() {}
	if userId <= 0 {
		return release, nil
	}
	sub, err := model.GetActiveUserSubscription(userId)
	if err != nil {
		return release, types.NewError(err, types.ErrorCodeQueryDataError, types.ErrOptionWithSkipRetry())
	}
	if sub == nil {
		return release, nil
	}
	maxActive, rpm := sub.Terms.MaxConcurrency, sub.Terms.Rpm
	var admitted bool
	var active int
	var retryAfter time.Duration
	if common.RedisEnabled {
		admitted, active, retryAfter, release, err = acquireRedisSlot(c.Request.Context(), userId, maxActive, rpm)
		if err != nil {
			// The limits protect capacity, not money: a Redis outage must not
			// stop paying users.
			common.SysError(common.LogText("failed to check the plan limits of user %d: %s", userId, err.Error()))
			return func() {}, nil
		}
	} else {
		admitted, active, retryAfter = localSlots.acquire(userId, maxActive, rpm, time.Now())
		if admitted {
			release = sync.OnceFunc(func() { localSlots.release(userId) })
		}
	}
	if !admitted {
		model.RecordRateLimited(userId)
		c.Header("Retry-After", strconv.Itoa(max(int((retryAfter+time.Second-1)/time.Second), 1)))
		return func() {}, gatewayRefusal(http.StatusTooManyRequests, types.ErrorCodeRateLimited,
			fmt.Sprintf("Too many requests. Your plan allows %s concurrent requests and %s requests per minute. Retry shortly, or upgrade your plan for higher limits.", limitText(maxActive), limitText(rpm)),
			map[string]any{"plan": sub.Terms.Title, "concurrency": maxActive, "rpm": rpm})
	}
	model.RecordConcurrency(userId, active)
	return release, nil
}

func limitText(limit int) string {
	if limit <= 0 {
		return "unlimited"
	}
	return strconv.Itoa(limit)
}

func (s *subscriptionSlots) acquire(userId, maxActive, rpm int, now time.Time) (admitted bool, active int, retryAfter time.Duration) {
	s.Lock()
	defer s.Unlock()
	user := s.users[userId]
	if user == nil {
		user = &userSlots{}
		s.users[userId] = user
	}
	user.recent = slices.DeleteFunc(user.recent, func(at time.Time) bool { return now.Sub(at) >= rpmWindow })
	if maxActive > 0 && user.active >= maxActive {
		return false, user.active, time.Second
	}
	if rpm > 0 && len(user.recent) >= rpm {
		return false, user.active, rpmWindow - now.Sub(user.recent[0])
	}
	user.active++
	if rpm > 0 {
		user.recent = append(user.recent, now)
	}
	return true, user.active, 0
}

func (s *subscriptionSlots) release(userId int) {
	s.Lock()
	defer s.Unlock()
	user := s.users[userId]
	if user == nil {
		return
	}
	user.active--
	if user.active <= 0 && (len(user.recent) == 0 || time.Since(user.recent[len(user.recent)-1]) >= rpmWindow) {
		delete(s.users, userId)
	}
}

func acquireRedisSlot(ctx context.Context, userId, maxActive, rpm int) (admitted bool, active int, retryAfter time.Duration, release func(), err error) {
	runningKey := fmt.Sprintf("subscription_slots:{%d}:running", userId)
	recentKey := fmt.Sprintf("subscription_slots:{%d}:recent", userId)
	id := common.NewRequestId()
	reply, err := acquireSlotScript.Run(ctx, common.RDB, []string{runningKey, recentKey},
		time.Now().UnixMilli(), concurrencyLease.Milliseconds(), rpmWindow.Milliseconds(), maxActive, rpm, id).Int64Slice()
	if err != nil {
		return false, 0, 0, func() {}, err
	}
	release = sync.OnceFunc(func() {
		// The request's own context may already be cancelled.
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		if err := common.RDB.ZRem(ctx, runningKey, id).Err(); err != nil {
			common.SysError(common.LogText("failed to release a request slot of user %d: %s", userId, err.Error()))
		}
	})
	return reply[0] == 1, int(reply[1]), time.Duration(reply[2]) * time.Millisecond, release, nil
}
