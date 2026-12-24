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

import type { VipConfig, VipConfigResponse, VipUserPage } from './types'

type ApiResponse<T = unknown> = {
  success: boolean
  message?: string
  data?: T
}

function requireData<T>(response: ApiResponse<T>): T {
  if (!response.success || response.data === undefined) {
    throw createServerError(response)
  }
  return response.data
}

export async function getVipConfig(): Promise<VipConfigResponse> {
  const res = await api.get<ApiResponse<VipConfigResponse>>(
    '/api/vip/admin/config'
  )
  return requireData(res.data)
}

export async function updateVipConfig(config: VipConfig): Promise<void> {
  const res = await api.put<ApiResponse>('/api/vip/admin/config', config)
  requireServerSuccess(res.data)
}

export async function getVipUsers(params: {
  p: number
  page_size: number
  keyword?: string
  status?: 'active' | 'expired'
}): Promise<VipUserPage> {
  const res = await api.get<ApiResponse<VipUserPage>>('/api/vip/admin/users', {
    params,
  })
  return requireData(res.data)
}

/** Starts a membership, or adds the days to the end of a running one. */
export async function grantVip(userId: number, days: number): Promise<void> {
  const res = await api.post<ApiResponse>(
    `/api/vip/admin/users/${userId}/grant`,
    { days }
  )
  requireServerSuccess(res.data)
}

export async function stopVip(userId: number): Promise<void> {
  const res = await api.post<ApiResponse>(`/api/vip/admin/users/${userId}/stop`)
  requireServerSuccess(res.data)
}
