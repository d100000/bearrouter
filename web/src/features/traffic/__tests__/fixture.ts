/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import type { TrafficSnapshot } from '../api'

export const serverTraffic: TrafficSnapshot = {
  node: 'gateway-a',
  nodes: ['gateway-a', 'gateway-b'],
  config: {
    limit_gb: 100,
    upload: true,
    download: true,
    reset_day: 1,
    reset_time: '00:00',
    utc_offset_minutes: 480,
    warning_percent: 80,
    notify: true,
  },
  uploaded_bytes: 68_500_000_000,
  downloaded_bytes: 16_000_000_000,
  used_bytes: 84_500_000_000,
  last_24h_bytes: 5_200_000_000,
  projected_bytes: 125_000_000_000,
  cycle_start: Date.parse('2026-04-01T00:00:00+08:00') / 1000,
  cycle_end: Date.parse('2026-05-01T00:00:00+08:00') / 1000,
  observed_since: Date.parse('2026-04-01T00:00:00+08:00') / 1000,
  server_time: Date.parse('2026-04-23T05:00:20+08:00') / 1000,
  last_sample_at: Date.parse('2026-04-23T05:00:00+08:00') / 1000,
  status: 'warning',
  partial: false,
  interfaces: ['eth0'],
}
