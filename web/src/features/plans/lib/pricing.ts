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

/** What a subscription saves against paying the same usage as you go. */
export type QuotaSaving = {
  /** Whole percent off, rounded down. */
  percent: number
  /** What is left to pay in tenths of the price (折), rounded up to 0.1. */
  tenths: number
}

/**
 * Both figures are rounded against the plan, so the claim is never better than
 * the numbers. Null when the quota is worth no more than the price.
 */
function toQuotaSaving(ratio: number): QuotaSaving | null {
  // The margin keeps a float a hair off a whole number from being rounded on.
  const percent = Math.floor((1 - 1 / ratio) * 100 + 1e-9)
  if (ratio <= 1 || percent < 1) return null
  return { percent, tenths: Math.ceil((10 / ratio) * 10 - 1e-9) / 10 }
}

/**
 * What one plan saves when its whole monthly quota is used, for example $36 of
 * quota for $9.9. Null when the quota is unlimited or the period is not on sale.
 */
export function getQuotaSaving(
  plan: QuotaPriced,
  period: PlanPeriod
): QuotaSaving | null {
  return toQuotaSaving(getQuotaValueRatio(plan, period))
}

/**
 * What the quota of the whole period costs as you go, in US dollars: the
 * models are charged at the same prices then. Null when the plan saves nothing.
 */
export function getListPrice(
  plan: QuotaPriced,
  period: PlanPeriod
): number | null {
  if (!getQuotaSaving(plan, period)) return null
  const { config } = getCurrencyDisplay()
  return (
    (plan.window_month_quota / config.quotaPerUnit) * PLAN_PERIOD_MONTHS[period]
  )
}

/** The best case among the plans and the periods on sale. */
export function getBestQuotaSaving(
  plans: readonly QuotaPriced[]
): QuotaSaving | null {
  return toQuotaSaving(
    Math.max(
      0,
      ...plans.flatMap((plan) =>
        PLAN_PERIODS.map((period) => getQuotaValueRatio(plan, period))
      )
    )
  )
}

/**
 * Whether every plan saves the same in every period on sale, as a reader sees
 * it: then the best case is simply the discount.
 */
export function isSameQuotaSaving(plans: readonly QuotaPriced[]): boolean {
  const seen = plans.flatMap((plan) =>
    getAvailablePeriods([plan]).map((period) => {
      const saving = getQuotaSaving(plan, period)
      return saving ? `${saving.percent}/${saving.tenths}` : ''
    })
  )
  return new Set(seen).size === 1
}

/** A plan's quota measured against the lowest plan on offer. */
export type QuotaMultiple<P> = { base: P; times: number }

/**
 * How many times the quota of the lowest plan this one holds, by the window
 * that grows least and rounded down, so that it is true for all three. Null
 * for the lowest plan itself and where the quota is no larger.
 */
export function getQuotaMultiple<
  P extends Pick<
    Plan,
    | 'level_rank'
    | 'window_5h_quota'
    | 'window_week_quota'
    | 'window_month_quota'
  >,
>(plan: P, plans: readonly P[]): QuotaMultiple<P> | null {
  const base = plans.reduce(
    (lowest, item) => (item.level_rank < lowest.level_rank ? item : lowest),
    plan
  )
  const ratios = (
    ['window_5h_quota', 'window_week_quota', 'window_month_quota'] as const
  )
    // Without a limit of its own a window is larger than any other.
    .filter((key) => plan[key] > 0)
    .map((key) => (base[key] > 0 ? plan[key] / base[key] : 0))
  if (ratios.length === 0) return null
  // The margin keeps a float a hair below a whole number from being cut.
  const times = Math.floor(Math.min(...ratios) * 10 + 1e-9) / 10
  return times > 1 ? { base, times } : null
}

/** The least a month costs, whatever the period; null with nothing on sale. */
export function getLowestMonthlyPrice(plans: readonly Priced[]): number | null {
  const prices = plans.flatMap((plan) =>
    PLAN_PERIODS.flatMap((period) => {
      const price = getPlanPrice(plan, period)
      return price === null ? [] : [price / PLAN_PERIOD_MONTHS[period]]
    })
  )
  return prices.length > 0 ? Math.min(...prices) : null
}

/** Show an internal quota as money, whatever the site's quota display unit. */
export function formatQuotaAsMoney(
  quota: number,
  options?: CurrencyFormatOptions
): string {
  const { config } = getCurrencyDisplay()
  return formatBillingCurrencyFromUSD(quota / config.quotaPerUnit, options)
}
