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
import type { LogOtherData } from '../types'

export type LogFunding = {
  source: 'subscription' | 'wallet'
  /** i18n key of the source. */
  labelKey: string
  /** i18n key of why the balance paid; subscriptions need no reason. */
  reasonKey?: string
  /** Whole percent taken off by VIP. */
  vipDiscount?: number
}

const REASON_KEYS: Record<string, string> = {
  no_subscription: 'No subscription',
  quota_exhausted: 'Subscription quota used up',
  model_not_in_plan: 'Model not in the plan',
  balance_only: 'Balance-only model',
}

/** What paid for a request and why. Null for logs that do not say. */
export function getLogFunding(other: LogOtherData | null): LogFunding | null {
  if (other?.billing_source === 'subscription') {
    return { source: 'subscription', labelKey: 'Subscription' }
  }
  if (other?.billing_source !== 'wallet') return null

  const ratio = other.wallet_ratio
  const hasVipDiscount =
    other.wallet_ratio_source === 'vip' &&
    ratio !== undefined &&
    ratio >= 0 &&
    ratio < 1
  return {
    source: 'wallet',
    labelKey: 'Balance',
    reasonKey: REASON_KEYS[other.billing_reason ?? ''],
    vipDiscount: hasVipDiscount ? Math.round((1 - ratio) * 100) : undefined,
  }
}
