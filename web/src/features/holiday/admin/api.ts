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

import type {
  HolidayAmount,
  HolidayArea,
  HolidayPart,
  HolidayThemeId,
} from '../types'

/** What was changed on a theme. Without own dates it follows its holiday. */
export type HolidayThemeSetting = {
  disabled: boolean
  /** Wall-clock times of the site, see `wall-clock.ts`. */
  start: string
  end: string
  yearly: boolean
}

export type HolidayConfig = {
  enabled: boolean
  /** The changed themes only. */
  themes: Partial<Record<HolidayThemeId, HolidayThemeSetting>>
  /** An empty theme is the standard style; without a time nothing is pinned. */
  override: { theme: HolidayThemeId | ''; until: string }
  amount: HolidayAmount
  parts: HolidayPart[]
  areas: HolidayArea[]
  /** The wish of the holiday is written below the site name. */
  greeting: boolean
}

export type HolidaySlot = {
  /** Empty for the standard style. */
  theme: HolidayThemeId | ''
  start: string
  /** Not included. */
  end: string
}

/** The coming year with a setting, worked out by the server. */
export type HolidayYear = {
  now: string
  from: string
  to: string
  /** When every theme is due, whether it is enabled or not. */
  slots: HolidaySlot[]
  /** Which style the site has from now on, without gaps. */
  segments: HolidaySlot[]
}

type ApiResponse<T = unknown> = {
  success: boolean
  message?: string
  data?: T
}

export async function getHolidayConfig(): Promise<HolidayConfig> {
  const res = await api.get<ApiResponse<HolidayConfig>>(
    '/api/holiday/admin/config'
  )
  if (!res.data.success || !res.data.data) throw createServerError(res.data)
  return res.data.data
}

export async function updateHolidayConfig(
  config: HolidayConfig
): Promise<void> {
  const res = await api.put<ApiResponse>('/api/holiday/admin/config', config)
  requireServerSuccess(res.data)
}

/** Works out the year for a setting that is not saved yet. */
export async function previewHolidayConfig(
  config: HolidayConfig
): Promise<HolidayYear> {
  const res = await api.get<ApiResponse<HolidayYear>>(
    '/api/holiday/admin/preview',
    { params: { setting: JSON.stringify(config) } }
  )
  if (!res.data.success || !res.data.data) throw createServerError(res.data)
  return res.data.data
}
