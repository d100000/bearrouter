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

import { PLAN_PERIODS, type PlanPeriodPrices } from '@/features/plans'

export const MAX_PRICE_USD = 9999

/** A price is only checked while its period is on sale. */
export function periodPricesSchema(t: TFunction) {
  const price = z
    .object({
      price: z.coerce
        .number<number>()
        .min(0)
        .max(MAX_PRICE_USD, {
          message: t('The price cannot exceed {{max}} USD', {
            max: MAX_PRICE_USD,
          }),
        }),
      enabled: z.boolean(),
    })
    .refine((value) => !value.enabled || value.price > 0, {
      path: ['price'],
      message: t('Enter a price above zero, or switch this period off'),
    })
  return z.object({ month: price, quarter: price, year: price })
}

export type PeriodPriceValues = z.infer<ReturnType<typeof periodPricesSchema>>

export function readPeriodPrices(
  prices: PlanPeriodPrices | null | undefined
): PeriodPriceValues {
  const [month, quarter, year] = PLAN_PERIODS.map((period) => ({
    price: Number(prices?.[period]?.price ?? 0),
    enabled: prices?.[period]?.enabled === true,
  }))
  return { month, quarter, year }
}
