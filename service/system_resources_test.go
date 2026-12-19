package service

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"github.com/QuantumNous/new-api/common"
	"github.com/QuantumNous/new-api/constant"
	"github.com/QuantumNous/new-api/model"
	"github.com/QuantumNous/new-api/relaykit/dto"
	"github.com/QuantumNous/new-api/setting/system_setting"
	"github.com/glebarez/sqlite"
	"github.com/shirou/gopsutil/cpu"
	gnet "github.com/shirou/gopsutil/net"
	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"
	"gorm.io/driver/mysql"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func TestSystemResourceCounterRates(t *testing.T) {
	base := time.Date(2026, 10, 31, 0, 0, 0, 0, time.UTC)
	initialCPU := []cpu.TimesStat{{User: 10, Idle: 90}}
	initialNetwork := map[string]gnet.IOCountersStat{"eth0": {BytesRecv: 1000, BytesSent: 100}}
	var sampler systemResourceSampler
	first := sampler.advance(base, initialCPU, initialNetwork)
	assert.Nil(t, first.CPUPercent)
	assert.Nil(t, first.NetworkReceive)
	assert.Nil(t, first.NetworkSend)
	point := sampler.advance(base.Add(5*time.Second), []cpu.TimesStat{{User: 15, Idle: 95}}, map[string]gnet.IOCountersStat{"eth0": {BytesRecv: 6120, BytesSent: 2660}})
	require.NotNil(t, point.CPUPercent)
	require.NotNil(t, point.NetworkReceive)
	require.NotNil(t, point.NetworkSend)
	assert.Equal(t, 50.0, *point.CPUPercent)
	assert.Equal(t, 1024.0, *point.NetworkReceive)
	assert.Equal(t, 512.0, *point.NetworkSend)

	for _, tc := range []struct {
		name    string
		cpu     []cpu.TimesStat
		network map[string]gnet.IOCountersStat
		elapsed time.Duration
	}{
		{"counter reset", []cpu.TimesStat{{User: 1, Idle: 1}}, map[string]gnet.IOCountersStat{"eth0": {BytesRecv: 1, BytesSent: 1}}, 5 * time.Second},
		{"failed read", nil, nil, 5 * time.Second},
		{"stalled sampler", []cpu.TimesStat{{User: 20, Idle: 100}}, initialNetwork, time.Minute},
		{"clock moved backwards", initialCPU, initialNetwork, -time.Second},
	} {
		t.Run(tc.name, func(t *testing.T) {
			var sampler systemResourceSampler
			sampler.advance(base, initialCPU, initialNetwork)
			point := sampler.advance(base.Add(tc.elapsed), tc.cpu, tc.network)
			assert.Nil(t, point.CPUPercent)
			assert.Nil(t, point.NetworkReceive)
			assert.Nil(t, point.NetworkSend)
		})
	}

	// A replacement interface cannot inherit the old interface's byte count.
	point = sampler.advance(base.Add(10*time.Second), initialCPU, map[string]gnet.IOCountersStat{"eth1": {BytesRecv: 999999, BytesSent: 999999}})
	assert.Nil(t, point.NetworkReceive)
	assert.Nil(t, point.NetworkSend)
	point = sampler.advance(base.Add(15*time.Second), []cpu.TimesStat{{User: 10, Idle: 100}}, map[string]gnet.IOCountersStat{"eth1": {BytesRecv: 999999, BytesSent: 999999}})
	require.NotNil(t, point.CPUPercent)
	require.NotNil(t, point.NetworkReceive)
	assert.Zero(t, *point.CPUPercent, "actual idle CPU is zero, unlike a missing sample")
	assert.Zero(t, *point.NetworkReceive, "actual idle network is zero")
	sampler.advance(base.Add(20*time.Second), nil, nil)
	point = sampler.advance(base.Add(25*time.Second), initialCPU, initialNetwork)
	assert.Nil(t, point.CPUPercent, "a failed read clears the baseline")
	assert.Nil(t, point.NetworkReceive)
}

func TestSystemResourceUplinkInterfaces(t *testing.T) {
	const ipv4Header = "Iface\tDestination\tGateway \tFlags\tRefCnt\tUse\tMetric\tMask\t\tMTU\tWindow\tIRTT\n"
	const ipv6Unreachable = "00000000000000000000000000000000 00 00000000000000000000000000000000 00 00000000000000000000000000000000 ffffffff 00000001 00000000 00200200       lo\n"
	dockerHost := map[string]bool{"eth0": true, "docker0": true, "veth1a2b": true, "wg0": true, "tun0": true}
	for _, tc := range []struct {
		name     string
		eligible map[string]bool
		ipv4     string
		ipv6     string
		want     map[string]bool
	}{
		{
			name:     "container bridge, veth and tunnel traffic also crosses the uplink",
			eligible: dockerHost,
			ipv4: ipv4Header +
				"eth0\t00000000\t0100A8C0\t0003\t0\t0\t100\t00000000\t0\t0\t0\n" +
				"eth0\t0000A8C0\t00000000\t0001\t0\t0\t100\t00FFFFFF\t0\t0\t0\n" +
				"docker0\t000011AC\t00000000\t0001\t0\t0\t0\t0000FFFF\t0\t0\t0\n" +
				"wg0\t0000000A\t00000000\t0001\t0\t0\t0\t00FFFFFF\t0\t0\t0\n" +
				// OpenVPN redirect-gateway def1 covers 0.0.0.0/1 and 128.0.0.0/1, not the default route.
				"tun0\t00000000\t0100080A\t0003\t0\t0\t0\t00000080\t0\t0\t0\n" +
				"tun0\t00000080\t0100080A\t0003\t0\t0\t0\t00000080\t0\t0\t0\n",
			ipv6: ipv6Unreachable,
			want: map[string]bool{"eth0": true},
		},
		{
			name:     "every uplink of a multi-homed host counts",
			eligible: map[string]bool{"eth0": true, "eth1": true, "docker0": true},
			ipv4: ipv4Header +
				"eth0\t00000000\t0100A8C0\t0003\t0\t0\t100\t00000000\t0\t0\t0\n" +
				"eth1\t00000000\t0101A8C0\t0003\t0\t0\t200\t00000000\t0\t0\t0\n",
			want: map[string]bool{"eth0": true, "eth1": true},
		},
		{
			name:     "IPv6-only host uses the IPv6 default route",
			eligible: map[string]bool{"ens3": true, "docker0": true},
			ipv4:     ipv4Header,
			ipv6: "00000000000000000000000000000000 00 00000000000000000000000000000000 00 fe800000000000000000000000000001 00000400 00000001 00000000 00450003     ens3\n" +
				"fe800000000000000000000000000000 40 00000000000000000000000000000000 00 00000000000000000000000000000000 00000100 00000001 00000000 00000001     ens3\n" +
				ipv6Unreachable,
			want: map[string]bool{"ens3": true},
		},
		{
			name:     "no routing tables outside Linux keeps every eligible interface",
			eligible: map[string]bool{"en0": true, "utun3": true},
			want:     map[string]bool{"en0": true, "utun3": true},
		},
		{
			name:     "a default route on an interface that is down keeps every eligible interface",
			eligible: map[string]bool{"eth1": true, "docker0": true},
			ipv4:     ipv4Header + "eth0\t00000000\t0100A8C0\t0003\t0\t0\t100\t00000000\t0\t0\t0\n",
			want:     map[string]bool{"eth1": true, "docker0": true},
		},
	} {
		t.Run(tc.name, func(t *testing.T) {
			assert.Equal(t, tc.want, uplinkInterfaces(tc.eligible, tc.ipv4, tc.ipv6))
		})
	}
}

func TestSystemResourceDatabaseMatrix(t *testing.T) {
	for _, dialect := range []string{"sqlite", "mysql", "postgres"} {
		t.Run(dialect, func(t *testing.T) {
			var driver gorm.Dialector
			switch dialect {
			case "sqlite":
				driver = sqlite.Open(filepath.Join(t.TempDir(), "resources.db"))
			case "mysql":
				if os.Getenv("TEST_MYSQL_DSN") == "" {
					t.Skip("TEST_MYSQL_DSN is not configured")
				}
				driver = mysql.Open(os.Getenv("TEST_MYSQL_DSN"))
			case "postgres":
				if os.Getenv("TEST_POSTGRES_DSN") == "" {
					t.Skip("TEST_POSTGRES_DSN is not configured")
				}
				driver = postgres.Open(os.Getenv("TEST_POSTGRES_DSN"))
			}
			db, err := gorm.Open(driver, &gorm.Config{Logger: logger.Default.LogMode(logger.Silent)})
			require.NoError(t, err)
			sqlDB, err := db.DB()
			require.NoError(t, err)
			oldDB, oldType, oldNode := model.DB, common.MainDatabaseType(), common.NodeName
			common.SetMainDatabaseType(common.DatabaseType(dialect))
			common.NodeName = "网关-東京-α"
			model.DB = db
			tables := []any{&model.SystemResourceSample{}, &model.SystemTrafficState{}, &model.SystemTrafficSample{}}
			t.Cleanup(func() {
				model.DB, common.NodeName = oldDB, oldNode
				common.SetMainDatabaseType(oldType)
				require.NoError(t, db.Migrator().DropTable(tables...))
				require.NoError(t, sqlDB.Close())
			})
			var version string
			versionQuery := "SELECT version()"
			if dialect == "sqlite" {
				versionQuery = "SELECT sqlite_version()"
			}
			require.NoError(t, db.Raw(versionQuery).Scan(&version).Error)
			t.Logf("%s version: %s", dialect, version)
			for range 2 {
				require.NoError(t, db.AutoMigrate(tables...))
			}
			ctx := context.Background()
			base := time.Date(2026, 10, 31, 0, 0, 0, 0, time.UTC).Unix()
			node := "网关-東京-α"
			empty, err := model.ListSystemResourceSamples(ctx, node, base-43200, base)
			require.NoError(t, err)
			assert.Empty(t, empty, "fresh installs cannot invent 12 hours of history")
			percent, zero := 37.5, 0.0
			used, total := uint64(6<<30), uint64(16<<30)
			first := model.SystemResourcePoint{Timestamp: base, CPUPercent: &percent, MemoryUsed: &used, MemoryTotal: &total, NetworkReceive: &zero}
			require.NoError(t, model.SaveSystemResourceSample(ctx, node, first))
			require.NoError(t, model.SaveSystemResourceSample(ctx, node, first))
			missing := model.SystemResourcePoint{Timestamp: base + 180}
			require.NoError(t, model.SaveSystemResourceSample(ctx, node, missing))
			require.NoError(t, model.SaveSystemResourceSample(ctx, "another-node", first))
			expired := first
			expired.Timestamp = base - int64(SystemResourceRetention/time.Second) - 60
			require.NoError(t, model.SaveSystemResourceSample(ctx, node, expired))
			// Repeated migration with existing data must preserve nulls, zeroes,
			// large byte quantities, node isolation and composite uniqueness.
			for range 2 {
				require.NoError(t, db.AutoMigrate(tables...))
			}
			points, err := model.ListSystemResourceSamples(ctx, node, base-1, base+180)
			require.NoError(t, err)
			assert.Equal(t, []model.SystemResourcePoint{first, missing}, points)
			filtered, err := model.ListSystemResourceSamples(ctx, node, base+1, base+180)
			require.NoError(t, err)
			assert.Equal(t, []model.SystemResourcePoint{missing}, filtered)
			require.NoError(t, model.DeleteExpiredSystemResourceSamples(ctx, base-int64(SystemResourceRetention/time.Second)))
			all, err := model.ListSystemResourceSamples(ctx, node, expired.Timestamp, base+180)
			require.NoError(t, err)
			assert.Equal(t, points, all)
			cancelled, cancel := context.WithCancel(ctx)
			cancel()
			_, err = model.ListSystemResourceSamples(cancelled, node, base-1, base+180)
			require.ErrorIs(t, err, context.Canceled)
			verifySystemTraffic(t, node)
		})
	}
}

func TestSystemResourceTrafficCycles(t *testing.T) {
	cfg := TrafficConfig{LimitGB: 1.123, Upload: true, ResetDay: 31, ResetTime: "03:15", UTCOffsetMinutes: 345, WarningPercent: 80}
	require.True(t, cfg.valid())
	for _, tc := range []struct{ now, start, end string }{
		{"2027-02-27T21:29:59Z", "2027-01-30T21:30:00Z", "2027-02-27T21:30:00Z"},
		{"2027-02-27T21:30:00Z", "2027-02-27T21:30:00Z", "2027-03-30T21:30:00Z"},
		{"2028-03-01T00:00:00Z", "2028-02-28T21:30:00Z", "2028-03-30T21:30:00Z"},
		{"2027-01-01T00:00:00Z", "2026-12-30T21:30:00Z", "2027-01-30T21:30:00Z"},
	} {
		now, err := time.Parse(time.RFC3339, tc.now)
		require.NoError(t, err)
		start, end := cfg.cycle(now)
		assert.Equal(t, tc.start, time.Unix(start, 0).UTC().Format(time.RFC3339))
		assert.Equal(t, tc.end, time.Unix(end, 0).UTC().Format(time.RFC3339))
	}
	for _, patch := range []string{
		`{"limit_gb":-1}`, `{"limit_gb":1.0001}`, `{"limit_gb":1000001}`, `{"upload":false}`,
		`{"reset_day":0}`, `{"reset_day":32}`, `{"reset_time":"24:00"}`, `{"reset_time":"2:00"}`,
		`{"utc_offset_minutes":7}`, `{"utc_offset_minutes":855}`, `{"warning_percent":0}`, `{"warning_percent":100}`,
	} {
		invalid := cfg
		require.NoError(t, common.UnmarshalJsonStr(patch, &invalid))
		assert.False(t, invalid.valid(), patch)
	}
}

func verifySystemTraffic(t *testing.T, node string) {
	t.Helper()
	ctx := context.Background()
	empty, err := SystemTraffic(ctx, node, nil)
	require.NoError(t, err)
	assert.Zero(t, empty.LastSampleAt)
	assert.True(t, empty.Partial)
	assert.Equal(t, "unlimited", empty.Status)
	assert.Nil(t, empty.ProjectedBytes)
	assert.Equal(t, []string{node}, empty.Nodes)
	cfg := TrafficConfig{LimitGB: 1.5, Download: true, ResetDay: 1, ResetTime: "00:00", WarningPercent: 80, Notify: true}
	_, err = SystemTraffic(ctx, "bogus", &cfg)
	require.ErrorIs(t, err, ErrTrafficNode)
	_, err = SystemTraffic(ctx, node, &TrafficConfig{})
	require.ErrorIs(t, err, ErrTrafficConfig)
	_, err = SystemTraffic(ctx, node, &cfg)
	require.NoError(t, err)
	start := time.Date(2026, 11, 1, 0, 0, 0, 0, time.UTC).Unix()
	// Capture the rolling window boundary and two samples 30 seconds either
	// side of the monthly reset. The large pre-monitor totals are excluded.
	const initial = 1_000_000_000_000
	for _, point := range []struct {
		offset int64
		mb     uint64
	}{
		{-86460, 0}, {-86340, 120}, {-30, 300}, {30, 900}, {45, 1200}, {60, 1200},
	} {
		_, err = model.SaveSystemTrafficReading(ctx, node, start+point.offset, 100, map[string]model.TrafficCounters{
			"eth0": {Uploaded: initial + point.mb*1e6, Downloaded: initial + point.mb*2e6},
		})
		require.NoError(t, err)
	}
	_, err = model.SaveSystemTrafficReading(ctx, node, start+120, 100, nil)
	require.NoError(t, err)
	_, err = model.SaveSystemTrafficReading(ctx, "other", start, 100, map[string]model.TrafficCounters{"eth0": {Uploaded: 50}})
	require.NoError(t, err)
	other, err := SystemTraffic(ctx, "other", nil)
	require.NoError(t, err)
	assert.ElementsMatch(t, []string{node, "other"}, other.Nodes)
	assert.Equal(t, "unlimited", other.Status)
	assert.Zero(t, other.UsedBytes)
	state, err := model.GetSystemTrafficState(ctx, node)
	require.NoError(t, err)
	now := time.Unix(start+60, 0)
	snapshot, err := trafficSnapshot(ctx, state, now)
	require.NoError(t, err)
	assert.Equal(t, cfg, snapshot.Config)
	assert.Equal(t, []string{"eth0"}, snapshot.Interfaces)
	assert.Equal(t, now.Unix(), snapshot.LastSampleAt)
	assert.Equal(t, int64(600_000_000), snapshot.UploadedBytes)
	assert.Equal(t, int64(1_200_000_000), snapshot.DownloadedBytes)
	assert.Equal(t, snapshot.DownloadedBytes, snapshot.UsedBytes)
	assert.Equal(t, int64(2_160_000_000), snapshot.Last24hBytes)
	assert.Equal(t, "warning", snapshot.Status)
	assert.False(t, snapshot.Partial, "the gap was before the current cycle")
	assert.Nil(t, snapshot.ProjectedBytes)

	// Claims survive process restarts, allow escalation and retry expired leases.
	claimed, err := state.ClaimTrafficAlert(ctx, start, 1, start+60, start+660)
	require.NoError(t, err)
	require.True(t, claimed)
	claimed, err = state.ClaimTrafficAlert(ctx, start, 1, start+61, start+661)
	require.NoError(t, err)
	assert.False(t, claimed)
	claimed, err = state.ClaimTrafficAlert(ctx, start, 1, start+660, start+1260)
	require.NoError(t, err)
	require.True(t, claimed)
	require.NoError(t, state.FinishTrafficAlert(ctx, start, 1, start+1260))
	_, err = SystemTraffic(ctx, node, &cfg)
	require.NoError(t, err)
	claimed, err = state.ClaimTrafficAlert(ctx, start, 1, start+1300, start+1900)
	require.NoError(t, err)
	assert.False(t, claimed)
	claimed, err = state.ClaimTrafficAlert(ctx, start, 2, start+1300, start+1900)
	require.NoError(t, err)
	require.True(t, claimed)
	require.NoError(t, state.FinishTrafficAlert(ctx, start, 2, start+1900))

	cfg.Upload = true
	_, err = SystemTraffic(ctx, node, &cfg)
	require.NoError(t, err)
	state, err = model.GetSystemTrafficState(ctx, node)
	require.NoError(t, err)
	both, err := trafficSnapshot(ctx, state, now)
	require.NoError(t, err)
	assert.Equal(t, "exceeded", both.Status)
	assert.Equal(t, int64(1_800_000_000), both.UsedBytes)
	assert.Equal(t, int64(3_240_000_000), both.Last24hBytes)
	claimed, err = state.ClaimTrafficAlert(ctx, start, 2, start+1900, start+2500)
	require.NoError(t, err)
	assert.True(t, claimed, "a new policy re-arms alerts")

	// Reboot, counter rollback and interface replacement must not invent
	// traffic. Healthy interfaces continue to contribute independently.
	for _, point := range []struct {
		offset, boot int64
		counters     map[string]model.TrafficCounters
	}{
		{120, 101, map[string]model.TrafficCounters{"eth0": {Uploaded: 2 * initial, Downloaded: 2 * initial}}},
		{180, 101, map[string]model.TrafficCounters{"eth0": {Uploaded: 10}, "eth1": {Uploaded: initial}}},
		{240, 101, map[string]model.TrafficCounters{"eth0": {Uploaded: 60}, "eth1": {Uploaded: 0}}},
	} {
		state, err = model.SaveSystemTrafficReading(ctx, node, start+point.offset, point.boot, point.counters)
		require.NoError(t, err)
	}
	assert.Equal(t, int64(1_200_000_050), state.Uploaded)
	assert.Equal(t, int64(2_400_000_000), state.Downloaded)
	assert.Equal(t, start+240, state.LastGapAt)
	require.NoError(t, model.DeleteExpiredSystemTrafficSamples(ctx, start-3600))
	up, down, err := state.TrafficSince(ctx, start)
	require.NoError(t, err)
	assert.Equal(t, int64(600_000_050), up)
	assert.Equal(t, int64(1_200_000_000), down)
}

func TestSystemResourceTrafficProjection(t *testing.T) {
	now := time.Date(2026, 11, 2, 1, 0, 0, 0, time.UTC)
	state := model.SystemTrafficState{
		ObservedSince: now.Add(-time.Hour).Unix(), LastSampleAt: now.Unix(), Uploaded: 3600, Downloaded: 5000,
		Config: `{"reset_time":"00:00","upload":true,"download":false,"limit_gb":1}`,
	}
	snapshot, err := trafficSnapshot(context.Background(), state, now)
	require.NoError(t, err)
	require.NotNil(t, snapshot.ProjectedBytes)
	assert.Equal(t, int64(3600)+snapshot.CycleEnd-now.Unix(), *snapshot.ProjectedBytes)
	assert.Equal(t, "normal", snapshot.Status)
	stale, err := trafficSnapshot(context.Background(), state, now.Add(3*time.Minute))
	require.NoError(t, err)
	assert.True(t, stale.Partial)
	assert.Nil(t, stale.ProjectedBytes)
}

func TestSystemResourceTrafficAlerts(t *testing.T) {
	previousDB, previousRedis := model.DB, common.RedisEnabled
	previousWorker, previousClient, previousLimit := system_setting.WorkerUrl, httpClient, constant.NotifyLimitCount
	fetch := system_setting.GetFetchSetting()
	previousProtection := fetch.EnableSSRFProtection
	t.Cleanup(func() {
		model.DB, common.RedisEnabled = previousDB, previousRedis
		system_setting.WorkerUrl, httpClient, constant.NotifyLimitCount = previousWorker, previousClient, previousLimit
		fetch.EnableSSRFProtection = previousProtection
	})
	db, err := gorm.Open(sqlite.Open(filepath.Join(t.TempDir(), "alerts.db")), &gorm.Config{})
	require.NoError(t, err)
	sqlDB, err := db.DB()
	require.NoError(t, err)
	t.Cleanup(func() { require.NoError(t, sqlDB.Close()) })
	require.NoError(t, db.AutoMigrate(&model.SystemTrafficState{}, &model.SystemTrafficSample{}, &model.User{}))
	model.DB, common.RedisEnabled = db, false
	var mu sync.Mutex
	var titles []string
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var payload WebhookPayload
		if assert.NoError(t, common.DecodeJson(r.Body, &payload)) {
			assert.Contains(t, payload.Content, "edge-1")
			mu.Lock()
			titles = append(titles, r.URL.Path+" "+payload.Title)
			mu.Unlock()
		}
		w.WriteHeader(http.StatusNoContent)
	}))
	t.Cleanup(server.Close)
	system_setting.WorkerUrl, httpClient, constant.NotifyLimitCount = "", server.Client(), 100
	fetch.EnableSSRFProtection = false
	for _, u := range []struct {
		name         string
		role, status int
	}{
		{"root", common.RoleRootUser, common.UserStatusEnabled},
		{"admin", common.RoleAdminUser, common.UserStatusEnabled},
		{"disabled", common.RoleRootUser, common.UserStatusDisabled},
	} {
		settings, err := common.Marshal(dto.UserSetting{Language: "zhCN", NotifyType: dto.NotifyTypeWebhook, WebhookUrl: server.URL + "/" + u.name})
		require.NoError(t, err)
		require.NoError(t, db.Create(&model.User{Username: u.name, AffCode: u.name, Role: u.role, Status: u.status, Setting: string(settings)}).Error)
	}
	ctx := context.Background()
	cfg := TrafficConfig{LimitGB: 1, Upload: true, ResetDay: 1, ResetTime: "00:00", WarningPercent: 80, Notify: true}
	raw, err := common.Marshal(cfg)
	require.NoError(t, err)
	require.NoError(t, model.SaveSystemTrafficConfig(ctx, "edge-1", string(raw)))
	now := time.Date(2026, 11, 30, 23, 56, 0, 0, time.UTC)
	for minute, mb := range []uint64{0, 800, 850, 1000, 1010, 1810} {
		at := now.Add(time.Duration(minute) * time.Minute)
		state, err := model.SaveSystemTrafficReading(ctx, "edge-1", at.Unix(), 100, map[string]model.TrafficCounters{
			"eth0": {Uploaded: mb * 1e6, Downloaded: mb * 2e6},
		})
		require.NoError(t, err)
		require.NoError(t, checkTrafficAlert(ctx, state, at))
		require.NoError(t, checkTrafficAlert(ctx, state, at))
	}
	mu.Lock()
	defer mu.Unlock()
	assert.Equal(t, []string{"/root 服务器流量预警", "/root 服务器流量已达到月度限额", "/root 服务器流量预警"}, titles)
}
