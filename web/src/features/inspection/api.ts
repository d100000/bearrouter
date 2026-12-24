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
  InspectionConfig,
  InspectionConfigResponse,
  InspectionReportDetail,
  InspectionReportPage,
} from './types'

export const INSPECTION_REPORTS_QUERY_KEY = ['inspection', 'reports'] as const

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

export async function getInspectionConfig(): Promise<InspectionConfigResponse> {
  const res = await api.get<ApiResponse<InspectionConfigResponse>>(
    '/api/inspection/config'
  )
  return requireData(res.data)
}

export async function updateInspectionConfig(
  config: InspectionConfig
): Promise<void> {
  const res = await api.put<ApiResponse>('/api/inspection/config', config)
  requireServerSuccess(res.data)
}

export async function getInspectionReports(
  page: number,
  pageSize: number
): Promise<InspectionReportPage> {
  const res = await api.get<ApiResponse<InspectionReportPage>>(
    '/api/inspection/reports',
    { params: { p: page, page_size: pageSize } }
  )
  return requireData(res.data)
}

export async function getInspectionReport(
  id: number
): Promise<InspectionReportDetail> {
  const res = await api.get<ApiResponse<InspectionReportDetail>>(
    `/api/inspection/reports/${id}`
  )
  return requireData(res.data)
}

export async function runInspection(): Promise<void> {
  const res = await api.post<ApiResponse>('/api/inspection/run')
  requireServerSuccess(res.data)
}

export async function deleteInspectionReport(id: number): Promise<void> {
  const res = await api.delete<ApiResponse>(`/api/inspection/reports/${id}`)
  requireServerSuccess(res.data)
}
