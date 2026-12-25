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
import type {
  LocalizedContent,
  PlanPeriod,
  PlanPeriodPrices,
  PlanSummary,
  SubscriptionWindow,
} from '@/features/plans'

/** What a user can buy; grants and codes only show up in the order history. */
export type CheckoutAction = 'new' | 'renew' | 'upgrade' | 'convert' | 'vip'

export type MySubscription = {
  id: number
  plan: PlanSummary
  period: PlanPeriod
  start_time: number
  end_time: number
  days_left: number
  paid_total: number
  max_concurrency: number
  rpm: number
  all_models: boolean
  models?: string[] | null
  windows: SubscriptionWindow[]
  renew_count: number
  upgrade_count: number
  can_renew: boolean
  can_upgrade: boolean
  convert_periods?: PlanPeriod[] | null
}

export type BalanceUsage = {
  enabled: boolean
  /** Internal quota units; 0 means no limit. */
  daily_limit: number
  used_today: number
}

export type SubscriptionOverview = {
  subscription: MySubscription | null
  balance: number
  balance_usage: BalanceUsage
  vip: {
    available: boolean
    active: boolean
    start_time: number
    end_time: number
    period: PlanPeriod | ''
  }
  onboarding: {
    has_key: boolean
    has_subscription: boolean
    has_request: boolean
  }
}

export type CheckoutTarget = {
  action: CheckoutAction
  /** Left out for VIP, which is not a plan. */
  plan_id?: number
  period: PlanPeriod
}

export type CheckoutMethod = {
  type: string
  name: string
  /** What the gateway collects; left out when only the gateway knows. */
  charge?: number
  currency?: string
}

export type Quote = {
  action: CheckoutAction
  plan_id: number
  period: PlanPeriod
  from_plan_id: number
  amount: number
  amount_quota: number
  balance: number
  balance_enough: boolean
  new_price: number
  old_price: number
  remaining_periods: number
  paid_unexpired: number
  current_end: number
  new_end: number
  methods?: CheckoutMethod[] | null
}

export type CreateOrderRequest = CheckoutTarget & {
  payment_method: string
  expected_amount: number
  accept_terms: true
}

export type CreateOrderResult = {
  status: 'success' | 'pending'
  trade_no: string
  redirect_url?: string
  form?: { url: string; params: Record<string, unknown> }
}

export type OrderType = CheckoutAction | 'grant' | 'redeem'

export type OrderStatus =
  | 'pending'
  | 'success'
  | 'expired'
  | 'failed'
  | 'credited'

export type SubscriptionOrder = {
  id: number
  trade_no: string
  order_type: OrderType
  plan_id: number
  plan_title: string
  plan_i18n?: LocalizedContent | null
  from_plan_id: number
  period: PlanPeriod | ''
  money: number
  payment_method: string
  status: OrderStatus
  create_time: number
  complete_time: number
}

export type UsageDay = {
  /** YYYY-MM-DD in the site's time zone. */
  day: string
  requests: number
  subscription_quota: number
  wallet_quota: number
}

export type VipDiscount = { model: string; ratio: number }

export type VipInfo = {
  enabled: boolean
  name: string
  description?: string
  i18n?: LocalizedContent | null
  period_prices: PlanPeriodPrices
  discounts?: VipDiscount[] | null
  active: boolean
  end_time: number
}
