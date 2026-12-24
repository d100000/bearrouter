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
import { PLAN_PERIODS, type PlanPeriod } from '@/features/plans'
import { QUOTA_TYPE_VALUES } from '@/features/pricing/constants'
import { formatPrice, formatRequestPrice } from '@/features/pricing/lib/price'
import type { PricingModel } from '@/features/pricing/types'

import type { VipInfo } from '../types'

export type VipModelPrices =
  | { kind: 'request'; price: string; regular: string }
  | {
      kind: 'tokens'
      input: string
      output: string
      regularInput: string
      regularOutput: string
    }

/**
 * What a model costs with and without the VIP discount. Undefined for models
 * without a single list price, such as tiered ones: their discount is all
 * that can be shown.
 */
export function getVipModelPrices(
  model: PricingModel | undefined,
  ratio: number
): VipModelPrices | undefined {
  if (!model || model.billing_mode === 'tiered_expr') return undefined
  if (model.quota_type === QUOTA_TYPE_VALUES.REQUEST) {
    const discounted = {
      ...model,
      model_price: (model.model_price ?? 0) * ratio,
    }
    return {
      kind: 'request',
      price: formatRequestPrice(discounted),
      regular: formatRequestPrice(model),
    }
  }
  const discounted = { ...model, model_ratio: model.model_ratio * ratio }
  return {
    kind: 'tokens',
    input: formatPrice(discounted, 'input', 'M'),
    output: formatPrice(discounted, 'output', 'M'),
    regularInput: formatPrice(model, 'input', 'M'),
    regularOutput: formatPrice(model, 'output', 'M'),
  }
}

/** Periods VIP is on sale for, shortest first. */
export function getVipPeriods(vip: VipInfo): PlanPeriod[] {
  return PLAN_PERIODS.filter((period) => vip.period_prices[period]?.enabled)
}
