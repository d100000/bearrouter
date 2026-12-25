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
import type { TFunction } from 'i18next'

import type { StatusVariant } from '@/components/status-badge'
import {
  localizedField,
  type LocalizedContent,
  type PlanPeriod,
  type SubscriptionWindow,
  type SubscriptionWindowKey,
} from '@/features/plans'
import { getPaymentMethodName } from '@/features/wallet/lib/billing'

import type {
  CheckoutAction,
  OrderStatus,
  OrderType,
  SubscriptionOrder,
} from '../types'

// Every constant text in this file is an i18n key.

export const WINDOW_LABEL_KEYS: Record<SubscriptionWindowKey, string> = {
  '5h': '5-hour quota',
  week: 'Weekly quota',
  month: 'Monthly quota',
}

export const WINDOW_USED_UP_KEYS: Record<SubscriptionWindowKey, string> = {
  '5h': 'Your 5-hour quota is used up',
  week: 'Your weekly quota is used up',
  month: 'Your monthly quota is used up',
}

export const PERIOD_NAME_KEYS: Record<PlanPeriod, string> = {
  month: 'Monthly',
  quarter: 'Quarterly',
  year: 'Yearly',
}

/** On the button that pays: what happens, for what, and what it costs. */
export const PAY_LABEL_KEYS: Record<CheckoutAction, string> = {
  new: 'Get {{plan}} · Pay {{amount}}',
  renew: 'Renew {{plan}} · Pay {{amount}}',
  upgrade: 'Upgrade to {{plan}} · Pay {{amount}}',
  convert: 'Switch the period · Pay {{amount}}',
  vip: 'Get {{plan}} · Pay {{amount}}',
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

/** Name of the payment method of an order. */
export function getOrderMethodName(method: string, t: TFunction): string {
  if (!method) return '–'
  if (method === 'balance') return t('Balance')
  return getPaymentMethodName(method.replace(/^epay:/, ''), t)
}

/** Name of the plan of an order, as it was called when it was bought. */
export function getOrderPlanTitle(
  order: SubscriptionOrder,
  language: string
): string {
  const plan: { title: string; i18n?: LocalizedContent | null } = {
    title: order.plan_title,
    i18n: order.plan_i18n,
  }
  return localizedField(plan, 'title', language)
}
