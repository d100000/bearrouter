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
export type PlanPeriod = 'month' | 'quarter' | 'year'

export type SubscriptionWindowKey = '5h' | 'week' | 'month'

/** Price in US dollars; `enabled` is whether the period is on sale. */
export type PlanPrice = {
  price: number
  enabled: boolean
}

export type PlanPeriodPrices = Partial<Record<PlanPeriod, PlanPrice>>

/** Localized copy keyed by BCP-47 tag, then by field name. */
export type LocalizedContent = Record<
  string,
  Record<string, string | undefined> | undefined
>

/** The part of a plan that orders, logs and model lists carry along. */
export type PlanSummary = {
  id: number
  title: string
  i18n?: LocalizedContent | null
  level_rank: number
}

/** A limit of `0` means unlimited; quotas are internal quota units. */
export type Plan = PlanSummary & {
  subtitle?: string
  description?: string
  recommended: boolean
  enabled: boolean
  sort_order: number
  period_prices: PlanPeriodPrices
  window_5h_quota: number
  window_week_quota: number
  window_month_quota: number
  max_concurrency: number
  rpm: number
  all_models: boolean
  models?: string[] | null
  commission_ratio?: number
}

export type PublicPlan = {
  plan: Plan
  /** Models the plan can really use, after the site-wide model switch. */
  models: string[]
  model_count: number
  /** The ways to pay that are open now; older servers leave them out. */
  payment_methods?: { type: string; name: string }[] | null
}

export type SubscriptionWindow = {
  key: SubscriptionWindowKey
  limit: number
  used: number
  /** Used share, 0 to 1. */
  ratio: number
  /** Unix seconds; `0` while a 5-hour window has not started. */
  reset_at: number
}
