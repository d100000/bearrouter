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
  SubscriptionWindow,
  SubscriptionWindowKey,
} from '@/features/plans'
import type { UserModelRatio } from '@/features/users/types'

export const SUBSCRIBER_STATUSES = ['active', 'expiring', 'expired'] as const
export type SubscriberStatus = (typeof SUBSCRIBER_STATUSES)[number]

export const SUBSCRIBER_TAGS = [
  'loss',
  'upgrade',
  'inactive',
  'expiring',
  'shared',
  'healthy',
] as const
export type SubscriberTag = (typeof SUBSCRIBER_TAGS)[number]

export const SUBSCRIBER_SORTS = [
  'end_time',
  'usage',
  'cost',
  'margin',
  'last_request',
] as const
export type SubscriberSort = (typeof SUBSCRIBER_SORTS)[number]

/** One subscriber; usage and cost are those of the current month window. */
export type Subscriber = {
  user_id: number
  username: string
  email: string
  tags: SubscriberTag[] | null
  /** 0 when the user never had a subscription. */
  subscription_id: number
  plan_id: number
  plan_title: string
  period: PlanPeriod | ''
  vip: boolean
  status: SubscriberStatus | ''
  end_time: number
  days_left: number
  windows: SubscriptionWindow[] | null
  subscription_quota: number
  wallet_quota: number
  cost_quota: number
  /** US dollars. */
  paid: number
  /** US dollars; negative is a loss. */
  margin: number
  last_request_at: number
}

export type SubscriberParams = {
  p: number
  page_size: number
  keyword?: string
  plan_id?: number
  status?: SubscriberStatus
  tag?: SubscriberTag
  loss?: true
  sort?: SubscriberSort
  order?: 'asc' | 'desc'
}

export type SubscriberPage = {
  page: number
  page_size: number
  total: number
  items: Subscriber[] | null
}

/** Shares are 0 to 1; `cost_recovery` is above 1 for a loss. */
export type SubscriberMetrics = {
  quota_utilization: number
  /** Unix seconds; 0 when the quota lasts until its reset. */
  projected_exhaust_at: number
  window_hits: Record<SubscriptionWindowKey, number>
  cost_recovery: number
  wallet_share: number
  active_day_ratio: number
  peak_concurrency_ratio: number
  key_count: number
  ip_count: number
}

export type SubscriberLimits = {
  rate_limited: number
  blocked: number
  peak_concurrency: number
  hits_5h: number
  hits_week: number
  hits_month: number
}

export type SubscriberModelUsage = {
  model: string
  requests: number
  quota: number
  share: number
}

export type SubscriptionOrderType =
  | 'new'
  | 'renew'
  | 'upgrade'
  | 'convert'
  | 'vip'
  | 'grant'
  | 'redeem'

export type SubscriberOrder = {
  id: number
  order_type: SubscriptionOrderType
  plan_id: number
  plan_title: string
  plan_i18n?: LocalizedContent | null
  from_plan_id: number
  period: PlanPeriod | ''
  /** US dollars. */
  money: number
  payment_method: string
  status: 'pending' | 'success' | 'expired' | 'failed' | 'credited'
  create_time: number
  complete_time: number
  commission_quota: number
}

export type SubscriberDetailData = Subscriber & {
  start_time: number
  days_total: number
  /** US dollars. */
  paid_total: number
  renew_count: number
  upgrade_count: number
  balance_usage: { enabled: boolean; daily_limit: number }
  /** Unix seconds; 0 without a VIP membership. */
  vip_end_time: number
  max_concurrency: number
  rpm: number
  metrics: SubscriberMetrics
  limits: SubscriberLimits
  models: SubscriberModelUsage[] | null
  orders: SubscriberOrder[] | null
  model_ratios: UserModelRatio[] | null
}

export type SubscriberDaysRange = '7' | '30' | 'period'

export type SubscriberDay = {
  /** `YYYY-MM-DD` in the site's time zone. */
  day: string
  requests: number
  subscription_quota: number
  wallet_quota: number
  cost_quota: number
}

export type SubscriberDays = {
  days: SubscriberDay[] | null
  /** Month quota spread evenly over 30 days; 0 for an unlimited plan. */
  daily_reference: number
}

export type SubscriberActionBody =
  | { action: 'grant'; plan_id: number; period: PlanPeriod }
  | { action: 'extend'; days: number }
  | { action: 'reset'; windows: SubscriptionWindowKey[] }
  | { action: 'stop' }
