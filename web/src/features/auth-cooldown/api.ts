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

export type CooldownFlow = 'login' | 'register'

/** A client address that is refused now. */
export type ActiveCooldown = {
  id: number
  flow: CooldownFlow
  address: string
  strikes: number
  cooldown_until: number
}

/** One cooldown that was imposed. */
export type CooldownRecord = {
  id: number
  flow: CooldownFlow
  address: string
  strike: number
  failures: number
  started_at: number
  ends_at: number
  released_at: number
  released_by: number
}

export type CooldownFilter = { flow: string; address: string; page: number }

export const COOLDOWN_PAGE_SIZE = 20

type Page<T> = {
  success: boolean
  message?: string
  data: { page: { total: number; items: T[] | null }; now: number }
}

async function list<T>(url: string, filter: CooldownFilter) {
  const response = await api.get<Page<T>>(url, {
    params: {
      flow: filter.flow,
      address: filter.address,
      p: filter.page,
      page_size: COOLDOWN_PAGE_SIZE,
    },
    disableDuplicate: true,
  })
  const data = requireServerSuccess(response.data).data
  return {
    items: data.page.items ?? [],
    total: data.page.total,
    // The server's clock decides when a cooldown ends, not the browser's.
    clockOffset: data.now * 1000 - Date.now(),
  }
}

export function listActiveCooldowns(filter: CooldownFilter) {
  return list<ActiveCooldown>('/api/auth-cooldown', filter)
}

export function listCooldownRecords(filter: CooldownFilter) {
  return list<CooldownRecord>('/api/auth-cooldown/records', filter)
}

export type EmailAlert = {
  id: number
  reason: string
  sent: number
  used: number
  started_at: number
  ends_at: number
}

/** The account emails of the last 24 hours. */
export type EmailOverview = {
  totals:
    | { purpose: string; outcome: string; risk: string; total: number }[]
    | null
  signup_sent: number
  signup_used: number
  active: EmailAlert | null
  alerts: EmailAlert[] | null
  enforced: boolean
  third_party: boolean
}

export async function getEmailOverview(): Promise<EmailOverview> {
  const response = await api.get<{
    success: boolean
    message?: string
    data: EmailOverview
  }>('/api/auth-cooldown/emails', { disableDuplicate: true })
  return requireServerSuccess(response.data).data
}

export async function releaseCooldown(id: number) {
  const response = await api.post<{ success: boolean; message?: string }>(
    `/api/auth-cooldown/${id}/release`
  )
  requireServerSuccess(response.data)
}
