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

import type { OrderType } from '@/features/my-subscription/types'
import type { LocalizedContent } from '@/features/plans'
import type { UserWalletData } from '@/features/wallet/types'
import { api, getSelf } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

/** One commission earned on a subscription an invited person paid for. */
export type SubscriptionCommission = {
  id: number
  /** Masked by the server. */
  invitee_name: string
  plan_title: string
  plan_i18n?: LocalizedContent | null
  order_type: OrderType
  /** US dollars. */
  amount: number
  /** Percent, for example 10. */
  ratio: number
  /** Internal quota units. */
  commission_quota: number
  created_at: number
}

type CommissionsPage = {
  page: number
  page_size: number
  total: number
  items: SubscriptionCommission[] | null
}

async function getSubscriptionCommissions(
  page: number,
  pageSize: number
): Promise<CommissionsPage> {
  const res = await api.get<{ success: boolean; data: CommissionsPage }>(
    '/api/user/affiliate/commissions',
    { params: { p: page, page_size: pageSize } }
  )
  return requireServerSuccess(res.data).data
}

export function commissionsQueryOptions(page: number, pageSize: number) {
  return queryOptions({
    queryKey: ['referral', 'commissions', page, pageSize] as const,
    queryFn: () => getSubscriptionCommissions(page, pageSize),
  })
}

/** Reward totals of the signed-in account. */
export const referralAccountQueryOptions = queryOptions({
  queryKey: ['referral', 'account'] as const,
  queryFn: async () =>
    requireServerSuccess(await getSelf()).data as UserWalletData,
})
