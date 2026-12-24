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
import {
  createServerError,
  requireServerSuccess,
} from '@/lib/server-error-message'

/** Sample heat of one model in the public rankings. */
export type RankingsHeatModel = {
  model: string
  base_heat: number
  /** Growth per month, in percent. */
  growth_pct: number
  /** Random change from day to day, in percent. */
  volatility_pct: number
}

export type RankingsHeatConfig = {
  enabled: boolean
  models: RankingsHeatModel[] | null
  /** Tell visitors that the heat includes sample data. */
  disclose: boolean
}

export type RankingsHeatConfigResponse = RankingsHeatConfig & {
  /** `YYYY-MM-DD`, or empty before the first run. */
  last_generated_day: string
}

type ApiResponse<T = unknown> = {
  success: boolean
  message?: string
  data?: T
}

export async function getRankingsHeatConfig(): Promise<RankingsHeatConfigResponse> {
  const res = await api.get<ApiResponse<RankingsHeatConfigResponse>>(
    '/api/rankings/admin/config'
  )
  if (!res.data.success || !res.data.data) throw createServerError(res.data)
  return res.data.data
}

export async function updateRankingsHeatConfig(
  config: RankingsHeatConfig
): Promise<void> {
  const res = await api.put<ApiResponse>('/api/rankings/admin/config', config)
  requireServerSuccess(res.data)
}

export async function generateRankingsHeat(): Promise<void> {
  const res = await api.post<ApiResponse>('/api/rankings/admin/generate')
  requireServerSuccess(res.data)
}
