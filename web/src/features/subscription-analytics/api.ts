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
import type { ReportDays } from '@/features/subscriptions/admin-ui'
import { api } from '@/lib/api'
import { createServerError } from '@/lib/server-error-message'

import type { AnalyticsReport } from './types'

export async function getAnalyticsReport(
  days: ReportDays
): Promise<AnalyticsReport> {
  const res = await api.get<{
    success: boolean
    message?: string
    data?: AnalyticsReport
  }>('/api/subscription/admin/analytics', { params: { days } })
  if (!res.data.success || !res.data.data) throw createServerError(res.data)
  return res.data.data
}
