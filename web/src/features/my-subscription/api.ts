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
import { queryOptions } from '@tanstack/react-query'

import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

import type {
  CheckoutTarget,
  CreateOrderRequest,
  CreateOrderResult,
  Quote,
  SubscriptionOrder,
  SubscriptionOverview,
  UsageDay,
  VipInfo,
} from './types'

type Response<T> = { success: boolean; message?: string; data: T }

export type OrdersPage = {
  page: number
  page_size: number
  total: number
  items: SubscriptionOrder[] | null
}

export async function getSubscriptionOverview(): Promise<SubscriptionOverview> {
  const res = await api.get<Response<SubscriptionOverview>>(
    '/api/subscription/overview'
  )
  return requireServerSuccess(res.data).data
}

export async function updateBalanceUsage(request: {
  enabled: boolean
  daily_limit: number
}): Promise<void> {
  const res = await api.put('/api/subscription/balance-usage', request)
  requireServerSuccess(res.data)
}

export async function getQuote(target: CheckoutTarget): Promise<Quote> {
  const res = await api.post<Response<Quote>>('/api/subscription/quote', target)
  return requireServerSuccess(res.data).data
}

export async function createOrder(
  request: CreateOrderRequest
): Promise<CreateOrderResult> {
  const res = await api.post<Response<CreateOrderResult>>(
    '/api/subscription/orders',
    request
  )
  return requireServerSuccess(res.data).data
}

export async function getSubscriptionOrders(
  page: number,
  pageSize: number
): Promise<OrdersPage> {
  const res = await api.get<Response<OrdersPage>>('/api/subscription/orders', {
    params: { p: page, page_size: pageSize },
  })
  return requireServerSuccess(res.data).data
}

export async function getUsageDays(days: number): Promise<UsageDay[]> {
  const res = await api.get<Response<UsageDay[] | null>>(
    '/api/subscription/usage/days',
    { params: { days } }
  )
  return requireServerSuccess(res.data).data ?? []
}

export async function getVipInfo(): Promise<VipInfo> {
  const res = await api.get<Response<VipInfo>>('/api/vip')
  return requireServerSuccess(res.data).data
}

/** Every query below starts with this key, so a purchase can refresh them all. */
export const MY_SUBSCRIPTION_KEY = ['my-subscription'] as const

export const subscriptionOverviewQueryOptions = queryOptions({
  queryKey: [...MY_SUBSCRIPTION_KEY, 'overview'] as const,
  queryFn: getSubscriptionOverview,
  staleTime: 15 * 1000,
})

export function subscriptionOrdersQueryOptions(page: number, pageSize: number) {
  return queryOptions({
    queryKey: [...MY_SUBSCRIPTION_KEY, 'orders', page, pageSize] as const,
    queryFn: () => getSubscriptionOrders(page, pageSize),
  })
}

export function usageDaysQueryOptions(days: number) {
  return queryOptions({
    queryKey: [...MY_SUBSCRIPTION_KEY, 'usage-days', days] as const,
    queryFn: () => getUsageDays(days),
    staleTime: 60 * 1000,
  })
}

export const vipQueryOptions = queryOptions({
  queryKey: [...MY_SUBSCRIPTION_KEY, 'vip'] as const,
  queryFn: getVipInfo,
  staleTime: 60 * 1000,
})
