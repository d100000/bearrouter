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
import type { StatusVariant } from '@/components/status-badge'
import type {
  PlanPeriod,
  SubscriptionWindow,
  SubscriptionWindowKey,
} from '@/features/plans'

import type { CheckoutAction, OrderStatus, OrderType } from '../types'

// Every value in this file is an i18n key.

export const WINDOW_LABEL_KEYS: Record<SubscriptionWindowKey, string> = {
  '5h': '5-hour quota',
  week: 'Weekly quota',
  month: 'Monthly quota',
}

export const PERIOD_NAME_KEYS: Record<PlanPeriod, string> = {
  month: 'Monthly',
  quarter: 'Quarterly',
  year: 'Yearly',
}

export const CHECKOUT_TITLE_KEYS: Record<CheckoutAction, string> = {
  new: 'Subscribe',
  renew: 'Renew subscription',
  upgrade: 'Upgrade plan',
  convert: 'Switch to a longer period',
  vip: 'Get VIP',
}

export const ORDER_TYPE_KEYS: Record<OrderType, string> = {
  new: 'New subscription',
  renew: 'Renewal',
  upgrade: 'Upgrade',
  convert: 'Period change',
  vip: 'VIP',
  grant: 'Granted by an administrator',
  redeem: 'Redemption code',
}

export const ORDER_STATUS: Record<
  OrderStatus,
  { labelKey: string; variant: StatusVariant }
> = {
  pending: { labelKey: 'Awaiting payment', variant: 'warning' },
  success: { labelKey: 'Paid', variant: 'success' },
  expired: { labelKey: 'Expired', variant: 'neutral' },
  failed: { labelKey: 'Failed', variant: 'danger' },
  credited: { labelKey: 'Moved to your balance', variant: 'info' },
}

/** From this used share on, a window counts as running out. */
export const WINDOW_WARNING_RATIO = 0.8
/** From this many days on, the subscription counts as expiring. */
export const EXPIRING_DAYS = 7

export function isWindowRunningOut(window: SubscriptionWindow): boolean {
  return window.limit > 0 && window.ratio >= WINDOW_WARNING_RATIO
}
