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
import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

import type { TrafficConfig } from './lib/config'

export type TrafficSnapshot = {
  node: string
  nodes: string[]
  config: TrafficConfig
  uploaded_bytes: number
  downloaded_bytes: number
  used_bytes: number
  last_24h_bytes: number
  projected_bytes: number | null
  cycle_start: number
  cycle_end: number
  observed_since: number
  last_sample_at: number
  server_time: number
  status: 'unlimited' | 'normal' | 'warning' | 'exceeded'
  partial: boolean
  interfaces: string[]
}

type TrafficResponse = {
  success: boolean
  message?: string
  data: TrafficSnapshot
}

const path = '/api/performance/traffic'

export async function getTraffic(
  node: string | undefined,
  signal: AbortSignal
): Promise<TrafficSnapshot> {
  const response = await api.get<TrafficResponse>(path, {
    params: node ? { node } : undefined,
    disableDuplicate: true,
    signal,
  })
  return requireServerSuccess(response.data).data
}

export async function saveTraffic(input: {
  node: string
  config: TrafficConfig
}): Promise<TrafficSnapshot> {
  const response = await api.put<TrafficResponse>(path, input)
  return requireServerSuccess(response.data).data
}
