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
import { expect, test } from 'vitest'

import { resolveCheckoutTarget } from '../lib/checkout-target'
import { makeOverview, makeSubscription } from './fixtures'

const subscribed = makeOverview({ subscription: makeSubscription() })

test('a plan link opens a new purchase for someone without a subscription', () => {
  expect(
    resolveCheckoutTarget({ plan: 3, period: 'year' }, makeOverview())
  ).toEqual({ action: 'new', plan_id: 3, period: 'year' })
})

test('a link to another plan is an upgrade that keeps the billing period', () => {
  expect(
    resolveCheckoutTarget(
      { plan: 3, period: 'year', action: 'new' },
      subscribed
    )
  ).toEqual({ action: 'upgrade', plan_id: 3, period: 'month' })
})

test('a link to the own plan with a longer period is a period change', () => {
  expect(
    resolveCheckoutTarget({ plan: 2, period: 'year' }, subscribed)
  ).toEqual({ action: 'convert', plan_id: 2, period: 'year' })
})

test('a link to the own plan renews it', () => {
  expect(resolveCheckoutTarget({ plan: 2 }, subscribed)).toEqual({
    action: 'renew',
    plan_id: 2,
    period: 'month',
  })
})

test('a VIP link opens nothing when VIP is not on sale', () => {
  expect(
    resolveCheckoutTarget({ action: 'vip', period: 'year' }, subscribed)
  ).toBeUndefined()
})
