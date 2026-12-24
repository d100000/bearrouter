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
import { describe, expect, test } from 'vitest'

import { getLogFunding } from '../billing-source'

describe('log funding', () => {
  test('a request paid by the plan names the subscription without a reason', () => {
    expect(
      getLogFunding({
        billing_source: 'subscription',
        billing_reason: 'quota_exhausted',
      })
    ).toEqual({ source: 'subscription', labelKey: 'Subscription' })
  })

  test.each([
    ['no_subscription', 'No subscription'],
    ['quota_exhausted', 'Subscription quota used up'],
    ['model_not_in_plan', 'Model not in the plan'],
    ['balance_only', 'Balance-only model'],
  ])('a balance request with reason %s says why', (reason, key) => {
    expect(
      getLogFunding({ billing_source: 'wallet', billing_reason: reason })
        ?.reasonKey
    ).toBe(key)
  })

  test('a VIP ratio of 0.85 is a 15 percent discount', () => {
    expect(
      getLogFunding({
        billing_source: 'wallet',
        wallet_ratio: 0.85,
        wallet_ratio_source: 'vip',
      })?.vipDiscount
    ).toBe(15)
  })

  test('a personal ratio is not shown as a VIP discount', () => {
    expect(
      getLogFunding({
        billing_source: 'wallet',
        wallet_ratio: 0.85,
        wallet_ratio_source: 'user',
      })?.vipDiscount
    ).toBeUndefined()
  })

  test('a log without a source says nothing', () => {
    expect(getLogFunding({})).toBeNull()
    expect(getLogFunding(null)).toBeNull()
  })
})
