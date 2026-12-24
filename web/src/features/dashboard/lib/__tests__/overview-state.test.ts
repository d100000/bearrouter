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

import {
  makeOverview,
  makeSubscription,
} from '@/features/my-subscription/__tests__/fixtures'
import type { SubscriptionOverview } from '@/features/my-subscription/types'

import { getOverviewState, type OnboardingFlags } from '../overview-state'

const NO_FLAGS: OnboardingFlags = { keyCopied: false, payAsYouGo: false }

function currentStep(
  overview: Partial<SubscriptionOverview>,
  flags: Partial<OnboardingFlags> = {}
) {
  const state = getOverviewState(makeOverview(overview), {
    ...NO_FLAGS,
    ...flags,
  })
  return state.mode === 'onboarding' ? state.current : state.mode
}

describe('overview onboarding step', () => {
  test('starts with the key for a new account', () => {
    expect(currentStep({})).toBe('key')
  })

  test('moves to the plans once the key was copied', () => {
    expect(currentStep({}, { keyCopied: true })).toBe('plan')
  })

  test('returns to the key when every key was deleted', () => {
    expect(
      currentStep(
        {
          subscription: makeSubscription(),
          onboarding: {
            has_key: false,
            has_subscription: true,
            has_request: false,
          },
        },
        { keyCopied: true }
      )
    ).toBe('key')
  })

  test('moves to the first request with a subscription, even without copying the key', () => {
    expect(
      currentStep({
        subscription: makeSubscription(),
        onboarding: {
          has_key: true,
          has_subscription: true,
          has_request: false,
        },
      })
    ).toBe('request')
  })

  test('moves to the first request for pay as you go only with a balance', () => {
    const flags = { keyCopied: true, payAsYouGo: true }

    expect(currentStep({ balance: 0 }, flags)).toBe('plan')
    expect(currentStep({ balance: 500 }, flags)).toBe('request')
  })
})

describe('overview in normal use', () => {
  const onboarding = {
    has_key: false,
    has_subscription: true,
    has_request: true,
  }

  function activeState(subscription: SubscriptionOverview['subscription']) {
    return getOverviewState(
      makeOverview({ subscription, onboarding }),
      NO_FLAGS
    )
  }

  test('asks for nothing with quota and time left', () => {
    expect(activeState(makeSubscription())).toEqual({
      mode: 'active',
      needsUpgrade: false,
      needsRenewal: false,
      canChoosePlan: false,
    })
  })

  test('offers an upgrade from 80 percent of any window on', () => {
    const windows = makeSubscription().windows.map((window, index) =>
      index === 1 ? { ...window, used: 800, ratio: 0.8 } : window
    )

    expect(activeState(makeSubscription({ windows }))).toMatchObject({
      needsUpgrade: true,
    })
    expect(
      activeState(makeSubscription({ windows, can_upgrade: false }))
    ).toMatchObject({ needsUpgrade: false })
  })

  test.each([
    [7, true],
    [8, false],
  ])('with %i days left offers a renewal: %s', (daysLeft, needsRenewal) => {
    expect(
      activeState(makeSubscription({ days_left: daysLeft }))
    ).toMatchObject({ needsRenewal })
  })

  test('offers the plans without a subscription', () => {
    expect(activeState(null)).toMatchObject({ canChoosePlan: true })
  })
})
