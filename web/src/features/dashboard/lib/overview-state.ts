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
  EXPIRING_DAYS,
  isWindowRunningOut,
} from '@/features/my-subscription/lib/labels'
import type { SubscriptionOverview } from '@/features/my-subscription/types'

export type OnboardingStep = 'key' | 'plan' | 'request'

export const ONBOARDING_STEPS: readonly OnboardingStep[] = [
  'key',
  'plan',
  'request',
]

/** What the browser remembers about the first steps; the server cannot know. */
export type OnboardingFlags = {
  keyCopied: boolean
  /** Chose to start on the balance instead of buying a plan. */
  payAsYouGo: boolean
}

export type OverviewState =
  | { mode: 'onboarding'; current: OnboardingStep }
  | {
      mode: 'active'
      needsUpgrade: boolean
      needsRenewal: boolean
      canChoosePlan: boolean
    }

/**
 * Which of the overview's states applies. The first steps are gone for good
 * after the first successful request, whatever happens to keys and plans.
 */
export function getOverviewState(
  overview: SubscriptionOverview,
  flags: OnboardingFlags
): OverviewState {
  const { onboarding, subscription } = overview

  if (onboarding.has_request) {
    return {
      mode: 'active',
      needsUpgrade: Boolean(
        subscription?.can_upgrade &&
        subscription.windows.some(isWindowRunningOut)
      ),
      needsRenewal: Boolean(
        subscription?.can_renew && subscription.days_left <= EXPIRING_DAYS
      ),
      canChoosePlan: !subscription,
    }
  }

  // Someone who bought a plan first has moved past copying the key, but
  // nobody gets past a missing one.
  const hasPlan = onboarding.has_subscription || Boolean(subscription)
  if (!onboarding.has_key || (!flags.keyCopied && !hasPlan)) {
    return { mode: 'onboarding', current: 'key' }
  }
  if (!hasPlan && !(flags.payAsYouGo && overview.balance > 0)) {
    return { mode: 'onboarding', current: 'plan' }
  }
  return { mode: 'onboarding', current: 'request' }
}
