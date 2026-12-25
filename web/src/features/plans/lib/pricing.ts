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
import {
  formatBillingCurrencyFromUSD,
  getCurrencyDisplay,
  type CurrencyFormatOptions,
} from '@/lib/currency'

import type { Plan, PlanPeriod } from '../types'

export const PLAN_PERIODS: readonly PlanPeriod[] = ['month', 'quarter', 'year']

export const PLAN_PERIOD_MONTHS: Record<PlanPeriod, number> = {
  month: 1,
  quarter: 3,
  year: 12,
}

/** i18n keys of the period names, for example 月付. */
export const PLAN_PERIOD_LABEL_KEYS: Record<PlanPeriod, string> = {
  month: 'Pay monthly',
  quarter: 'Pay quarterly',
  year: 'Pay yearly',
}

/** i18n keys shown after a price, for example / 月. */
export const PLAN_PERIOD_UNIT_KEYS: Record<PlanPeriod, string> = {
  month: '/ month',
  quarter: '/ quarter',
  year: '/ year',
}

/** Anything sold by the period: a plan or VIP. */
type Priced = Pick<Plan, 'period_prices'>

/** Price in US dollars, or null when the period is not on sale. */
export function getPlanPrice(plan: Priced, period: PlanPeriod): number | null {
  const entry = plan.period_prices?.[period]
  return entry?.enabled ? entry.price : null
}

/** Periods on sale for at least one of the plans, shortest first. */
export function getAvailablePeriods(plans: readonly Priced[]): PlanPeriod[] {
  return PLAN_PERIODS.filter((period) =>
    plans.some((plan) => getPlanPrice(plan, period) !== null)
  )
}

/** Whole percent saved against paying monthly; 0 when there is nothing to compare. */
export function getPeriodSavingPercent(
  plan: Priced,
  period: PlanPeriod
): number {
  const monthly = getPlanPrice(plan, 'month')
  const price = getPlanPrice(plan, period)
  if (period === 'month' || !monthly || price === null) return 0
  const full = monthly * PLAN_PERIOD_MONTHS[period]
  return Math.max(0, Math.round((1 - price / full) * 100))
}

/** US dollars saved against paying monthly for the same time. */
export function getPeriodSaving(plan: Priced, period: PlanPeriod): number {
  const monthly = getPlanPrice(plan, 'month')
  const price = getPlanPrice(plan, period)
  if (monthly === null || price === null) return 0
  return Math.max(0, monthly * PLAN_PERIOD_MONTHS[period] - price)
}

/** The period to start with: the one that saves most, otherwise the shortest. */
export function getDefaultPeriod(plan: Priced): PlanPeriod {
  const periods = getAvailablePeriods([plan])
  return periods.reduce<PlanPeriod>(
    (best, period) =>
      getPeriodSavingPercent(plan, period) > getPeriodSavingPercent(plan, best)
        ? period
        : best,
    periods[0] ?? 'month'
  )
}

type QuotaPriced = Pick<Plan, 'period_prices' | 'window_month_quota'>

/** Monthly quota in US dollars over the price of one month; 0 without both. */
function getQuotaValueRatio(plan: QuotaPriced, period: PlanPeriod): number {
  const price = getPlanPrice(plan, period)
  if (!price || plan.window_month_quota <= 0) return 0
  const { config } = getCurrencyDisplay()
  const quotaValue = plan.window_month_quota / config.quotaPerUnit
  return quotaValue / (price / PLAN_PERIOD_MONTHS[period])
}

/**
 * How many times its monthly price the monthly quota of a plan is worth, to
 * one decimal. 0 when the quota is unlimited, the period is not on sale, or
 * the quota is worth no more than the price.
 */
export function getQuotaValueTimes(
  plan: QuotaPriced,
  period: PlanPeriod
): number {
  const ratio = getQuotaValueRatio(plan, period)
  return ratio > 1 ? Math.round(ratio * 10) / 10 : 0
}

/** The most a subscription saves against paying the same usage as you go. */
export type QuotaSaving = {
  /** Whole percent off, rounded down. */
  percent: number
  /** What is left to pay in tenths of the price (折), rounded up to 0.1. */
  tenths: number
}

/**
 * The best case among the plans and the periods on sale: the whole monthly
 * quota used, at the price of the cheapest month. Both figures are rounded
 * against the plan, so the claim is never better than the numbers. Null when
 * no plan gives more quota than it costs.
 */
export function getBestQuotaSaving(
  plans: readonly QuotaPriced[]
): QuotaSaving | null {
  const best = Math.max(
    0,
    ...plans.flatMap((plan) =>
      PLAN_PERIODS.map((period) => getQuotaValueRatio(plan, period))
    )
  )
  // The margin keeps a float a hair off a whole number from being rounded on.
  const percent = Math.floor((1 - 1 / best) * 100 + 1e-9)
  if (best <= 1 || percent < 1) return null
  return { percent, tenths: Math.ceil((10 / best) * 10 - 1e-9) / 10 }
}

/** Show an internal quota as money, whatever the site's quota display unit. */
export function formatQuotaAsMoney(
  quota: number,
  options?: CurrencyFormatOptions
): string {
  const { config } = getCurrencyDisplay()
  return formatBillingCurrencyFromUSD(quota / config.quotaPerUnit, options)
}
