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
import { z } from 'zod'

import type { User, UserAffiliatePayload } from '../types'

/** The select value that stands for "no level". */
export const NO_AFFILIATE_LEVEL = '0'

function isRatio(value: string): boolean {
  const ratio = Number(value)
  return value.trim() !== '' && ratio >= 0 && ratio <= 100
}

// The ratio keeps the text that was typed, so that an empty field is
// reported instead of being read as 0.
export const userAffiliateFormSchema = z
  .object({
    levelId: z.string(),
    levelLocked: z.boolean(),
    ownRatio: z.boolean(),
    ratio: z.string(),
  })
  .superRefine((values, context) => {
    if (values.ownRatio && !isRatio(values.ratio)) {
      context.addIssue({
        code: 'custom',
        path: ['ratio'],
        message: 'Enter a ratio from 0 to 100',
      })
    }
  })

export type UserAffiliateFormValues = z.infer<typeof userAffiliateFormSchema>

export function userAffiliateFormDefaults(
  affiliate: User['affiliate']
): UserAffiliateFormValues {
  return {
    levelId: String(affiliate?.level_id ?? 0),
    levelLocked: affiliate?.level_locked ?? false,
    ownRatio: affiliate?.custom_ratio != null,
    ratio:
      affiliate?.custom_ratio == null ? '' : String(affiliate.custom_ratio),
  }
}

export function userAffiliatePayload(
  values: UserAffiliateFormValues
): UserAffiliatePayload {
  return {
    level_id: Number(values.levelId),
    level_locked: values.levelLocked,
    custom_ratio: values.ownRatio ? Number(values.ratio) : null,
  }
}
