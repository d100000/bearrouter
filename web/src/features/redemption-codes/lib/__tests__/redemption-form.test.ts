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
import { describe, expect, it } from 'vitest'

import {
  getRedemptionFormSchema,
  REDEMPTION_FORM_DEFAULT_VALUES,
  transformFormDataToPayload,
} from '../redemption-form'

const t = ((key: string) => key) as unknown as TFunction

describe('redemption code form', () => {
  const subscription = {
    ...REDEMPTION_FORM_DEFAULT_VALUES,
    name: 'Launch',
    type: 'subscription' as const,
    plan_id: 2,
    period: 'year' as const,
  }

  it('sends a plan and no quota for a subscription code', () => {
    expect(transformFormDataToPayload(subscription)).toMatchObject({
      quota: 0,
      plan_id: 2,
      period: 'year',
    })
  })

  it('forgets a chosen plan when the code is for balance after all', () => {
    expect(
      transformFormDataToPayload({ ...subscription, type: 'balance' })
    ).toMatchObject({ quota: 5_000_000, plan_id: 0, period: '' })
  })

  it('needs a plan only for a subscription code', () => {
    const schema = getRedemptionFormSchema(t)
    const withoutPlan = { ...subscription, plan_id: 0 }
    expect(schema.safeParse(withoutPlan).success).toBe(false)
    expect(schema.safeParse({ ...withoutPlan, type: 'balance' }).success).toBe(
      true
    )
  })
})
