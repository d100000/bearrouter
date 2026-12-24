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
import type { LocalizedContent } from '@/features/plans'
import type { SubscriptionOrderType } from '@/features/subscribers/types'
import type { User } from '@/features/users/types'
import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

/** Invitation and commission figures of the whole site. */
export type AffiliateTotals = {
  /** Accounts that invited at least one account. */
  inviters: number
  invitees: number
  invitee_consumed: number
  commission_total: number
}

/** One account in the inviter list. */
export type AffiliateInviter = {
  id: number
  username: string
  display_name: string
  status: number
  /** Invitation reward balance the account has not moved to its wallet. */
  aff_quota: number
  affiliate: NonNullable<User['affiliate']>
}

/** One account an inviter brought in. */
export type AffiliateInvitee = {
  id: number
  username: string
  display_name: string
  status: number
  used_quota: number
  created_at: number
  /** False until a settlement run has started counting the account. */
  tracked: boolean
  commission: number
  settled_at: number
}

export type InviterSort = 'commission' | 'consumed' | 'invites'

export type InviterFilter = { keyword: string; sort: InviterSort; page: number }

export const AFFILIATE_PAGE_SIZE = 20

type ServerResponse<T> = { success: boolean; message?: string; data: T }
type ServerPage<T> = { total: number; items: T[] | null }

export async function getAffiliateTotals() {
  const response = await api.get<ServerResponse<AffiliateTotals>>(
    '/api/affiliate/totals'
  )
  return requireServerSuccess(response.data).data
}

export async function listAffiliateInviters(filter: InviterFilter) {
  const response = await api.get<ServerResponse<ServerPage<AffiliateInviter>>>(
    '/api/affiliate/inviters',
    {
      params: {
        keyword: filter.keyword,
        sort: filter.sort,
        p: filter.page,
        page_size: AFFILIATE_PAGE_SIZE,
      },
      // The list is read again right after a ratio or level is saved.
      disableDuplicate: true,
    }
  )
  const page = requireServerSuccess(response.data).data
  return { items: page.items ?? [], total: page.total }
}

export async function listAffiliateInvitees(inviterId: number, page: number) {
  const response = await api.get<ServerResponse<ServerPage<AffiliateInvitee>>>(
    `/api/affiliate/inviters/${inviterId}/invitees`,
    { params: { p: page, page_size: AFFILIATE_PAGE_SIZE } }
  )
  const data = requireServerSuccess(response.data).data
  return { items: data.items ?? [], total: data.total }
}

/** Commission of one paid subscription order. */
export type SubscriptionCommission = {
  id: number
  inviter_id: number
  inviter_name: string
  invitee_id: number
  invitee_name: string
  plan_title: string
  plan_i18n?: LocalizedContent | null
  order_type: SubscriptionOrderType
  /** What the invitee paid, in US dollars. */
  amount: number
  /** Percent of the payment. */
  ratio: number
  commission_quota: number
  trade_no: string
  created_at: number
}

export async function listSubscriptionCommissions(
  keyword: string,
  page: number
) {
  const response = await api.get<
    ServerResponse<ServerPage<SubscriptionCommission>>
  >('/api/affiliate/subscription-commissions', {
    params: { keyword, p: page, page_size: AFFILIATE_PAGE_SIZE },
  })
  const data = requireServerSuccess(response.data).data
  return { items: data.items ?? [], total: data.total }
}
