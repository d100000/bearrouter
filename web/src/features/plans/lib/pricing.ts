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

/** Price in US dollars, or null when the period is not on sale. */
export function getPlanPrice(plan: Plan, period: PlanPeriod): number | null {
  const entry = plan.period_prices?.[period]
  return entry?.enabled ? entry.price : null
}

/** Periods on sale for at least one of the plans, shortest first. */
export function getAvailablePeriods(plans: readonly Plan[]): PlanPeriod[] {
  return PLAN_PERIODS.filter((period) =>
    plans.some((plan) => getPlanPrice(plan, period) !== null)
  )
}

/** Whole percent saved against paying monthly; 0 when there is nothing to compare. */
export function getPeriodSavingPercent(plan: Plan, period: PlanPeriod): number {
  const monthly = getPlanPrice(plan, 'month')
  const price = getPlanPrice(plan, period)
  if (period === 'month' || !monthly || price === null) return 0
  const full = monthly * PLAN_PERIOD_MONTHS[period]
  return Math.max(0, Math.round((1 - price / full) * 100))
}

/** Show an internal quota as money, whatever the site's quota display unit. */
export function formatQuotaAsMoney(
  quota: number,
  options?: CurrencyFormatOptions
): string {
  const { config } = getCurrencyDisplay()
  return formatBillingCurrencyFromUSD(quota / config.quotaPerUnit, options)
}
