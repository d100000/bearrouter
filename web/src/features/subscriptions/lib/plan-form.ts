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
import { z } from 'zod'

import { PLAN_PERIODS } from '@/features/plans'
import { parseQuotaFromDollars, quotaUnitsToEditableAmount } from '@/lib/format'

import {
  cleanLocalizedContent,
  readLocalizedContent,
} from '../admin-ui/localized-content'
import { periodPricesSchema, readPeriodPrices } from '../admin-ui/period-prices'
import type { AdminPlan, PlanPayload } from '../types'

const TEXT_FIELDS = ['title', 'subtitle', 'description'] as const

export function getPlanFormSchema(t: TFunction) {
  const limit = z.coerce.number<number>().min(0)
  const text = z.object({
    title: z.string().max(128),
    subtitle: z.string().max(255),
    description: z.string(),
  })
  return z
    .object({
      title: z.string().trim().min(1, t('Please enter plan title')).max(128),
      subtitle: z.string().max(255),
      description: z.string(),
      i18n: z.object({ en: text, 'zh-TW': text }),
      level_rank: z.coerce.number<number>().int().min(0),
      recommended: z.boolean(),
      enabled: z.boolean(),
      period_prices: periodPricesSchema(t),
      window_5h_amount: limit,
      window_week_amount: limit,
      window_month_amount: limit,
      max_concurrency: limit.int(),
      rpm: limit.int(),
      all_models: z.boolean(),
      models: z.array(z.string()),
      commission_ratio: z.coerce.number<number>().min(0).max(100),
      stripe_price_id: z.string().trim(),
      creem_product_id: z.string().trim(),
      waffo_pancake_product_id: z.string().trim(),
    })
    .superRefine((values, context) => {
      if (!values.all_models && values.models.length === 0) {
        context.addIssue({
          code: 'custom',
          path: ['models'],
          message: t('Select at least one model'),
        })
      }
      const onSale = PLAN_PERIODS.some(
        (period) => values.period_prices[period].enabled
      )
      if (values.enabled && !onSale) {
        context.addIssue({
          code: 'custom',
          path: ['enabled'],
          message: t('A plan on sale needs at least one billing period'),
        })
      }
    })
}

export type PlanFormValues = z.infer<ReturnType<typeof getPlanFormSchema>>

/** Form values of a plan, or those of an empty form. */
export function planToFormValues(plan?: AdminPlan): PlanFormValues {
  return {
    title: plan?.title ?? '',
    subtitle: plan?.subtitle ?? '',
    description: plan?.description ?? '',
    i18n: readLocalizedContent(plan?.i18n, TEXT_FIELDS),
    level_rank: plan?.level_rank ?? 1,
    recommended: plan?.recommended ?? false,
    enabled: plan?.enabled ?? true,
    period_prices: plan
      ? readPeriodPrices(plan.period_prices)
      : readPeriodPrices({ month: { price: 0, enabled: true } }),
    window_5h_amount: quotaUnitsToEditableAmount(plan?.window_5h_quota ?? 0),
    window_week_amount: quotaUnitsToEditableAmount(
      plan?.window_week_quota ?? 0
    ),
    window_month_amount: quotaUnitsToEditableAmount(
      plan?.window_month_quota ?? 0
    ),
    max_concurrency: plan?.max_concurrency ?? 0,
    rpm: plan?.rpm ?? 0,
    all_models: plan?.all_models ?? true,
    models: plan?.models ?? [],
    commission_ratio: plan?.commission_ratio ?? 0,
    stripe_price_id: plan?.stripe_price_id ?? '',
    creem_product_id: plan?.creem_product_id ?? '',
    waffo_pancake_product_id: plan?.waffo_pancake_product_id ?? '',
  }
}

/** The input shows a rounded amount, so an untouched one keeps its exact units. */
function toQuotaUnits(amount: number, original = 0): number {
  return quotaUnitsToEditableAmount(original) === amount
    ? original
    : parseQuotaFromDollars(amount)
}

/**
 * Base fields this form no longer shows. The server still stores them; the
 * windows and period prices replace their meaning.
 */
const NEW_PLAN_BASE_FIELDS = {
  currency: 'USD',
  duration_unit: 'month',
  duration_value: 1,
  quota_reset_period: 'never',
  total_amount: 0,
  allow_balance_pay: true,
  allow_wallet_overflow: true,
  max_purchase_per_user: 0,
  upgrade_group: '',
  downgrade_group: '',
  sort_order: 0,
} as const

/** The plan to send. Everything the form does not edit keeps its stored value. */
export function formValuesToPlanPayload(
  values: PlanFormValues,
  original?: AdminPlan
): PlanPayload {
  const {
    window_5h_amount: window5h,
    window_week_amount: windowWeek,
    window_month_amount: windowMonth,
    ...fields
  } = values
  const plan = {
    ...NEW_PLAN_BASE_FIELDS,
    ...original,
    ...fields,
    i18n: cleanLocalizedContent(values.i18n, original?.i18n),
    window_5h_quota: toQuotaUnits(window5h, original?.window_5h_quota),
    window_week_quota: toQuotaUnits(windowWeek, original?.window_week_quota),
    window_month_quota: toQuotaUnits(windowMonth, original?.window_month_quota),
    models: values.all_models ? [] : values.models,
  }
  // Older code paths still read one price; give them the shortest period's.
  const firstPeriod = PLAN_PERIODS.find(
    (period) => values.period_prices[period].enabled
  )
  return {
    plan: {
      ...plan,
      price_amount: firstPeriod
        ? values.period_prices[firstPeriod].price
        : (original?.price_amount ?? 0),
    },
  }
}
