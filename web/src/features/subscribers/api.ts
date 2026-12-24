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

import type {
  SubscriberActionBody,
  SubscriberDays,
  SubscriberDaysRange,
  SubscriberDetailData,
  SubscriberPage,
  SubscriberParams,
} from './types'

type ApiResponse<T = unknown> = {
  success: boolean
  message?: string
  data?: T
}

const SUBSCRIBERS_URL = '/api/subscription/admin/subscribers'

/** Root of every query about subscribers; an admin action refreshes them all. */
export const SUBSCRIBERS_QUERY_KEY = ['admin-subscribers'] as const

export async function getSubscribers(
  params: SubscriberParams
): Promise<SubscriberPage | undefined> {
  const res = await api.get<ApiResponse<SubscriberPage>>(SUBSCRIBERS_URL, {
    params,
  })
  return requireServerSuccess(res.data).data
}

export async function getSubscriber(
  userId: number
): Promise<SubscriberDetailData | null> {
  const res = await api.get<ApiResponse<SubscriberDetailData | null>>(
    `${SUBSCRIBERS_URL}/${userId}`
  )
  return requireServerSuccess(res.data).data ?? null
}

export async function getSubscriberDays(
  userId: number,
  range: SubscriberDaysRange
): Promise<SubscriberDays | null> {
  const res = await api.get<ApiResponse<SubscriberDays>>(
    `${SUBSCRIBERS_URL}/${userId}/days`,
    { params: { range } }
  )
  return requireServerSuccess(res.data).data ?? null
}

/** Every action is written to the audit log by the server. */
export async function runSubscriberAction(
  userId: number,
  request: SubscriberActionBody
): Promise<void> {
  const { action, ...body } = request
  const res = await api.post<ApiResponse>(
    `${SUBSCRIBERS_URL}/${userId}/${action}`,
    body
  )
  requireServerSuccess(res.data)
}
