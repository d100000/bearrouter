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
import type { PlanPeriod } from '@/features/plans'

import type {
  CheckoutAction,
  CheckoutTarget,
  MySubscription,
  SubscriptionOverview,
} from '../types'

/** The search params of /checkout, and of links to a purchase in the console. */
export type CheckoutSearch = {
  plan?: number
  period?: PlanPeriod
  action?: CheckoutAction
  /** Order whose payment is followed: its number, or `latest` for the newest. */
  order?: string
}

function getPlanAction(
  subscription: MySubscription,
  search: CheckoutSearch
): CheckoutAction {
  if (search.plan !== subscription.plan.id) return 'upgrade'
  const convertible = subscription.convert_periods ?? []
  return search.period && convertible.includes(search.period)
    ? 'convert'
    : 'renew'
}

/**
 * Turns a link such as `/checkout?plan=2&period=year` into the purchase it
 * means for this user. The plan decides over a stale `action`: someone who
 * already holds a plan cannot buy it as new. Undefined when the user still has
 * to choose something.
 */
export function resolveCheckoutTarget(
  search: CheckoutSearch,
  overview: SubscriptionOverview
): CheckoutTarget | undefined {
  const { subscription } = overview
  if (search.action === 'vip') {
    if (!overview.vip.available) return undefined
    return { action: 'vip', period: search.period ?? 'month' }
  }

  if (!subscription) {
    if (!search.plan) return undefined
    return {
      action: 'new',
      plan_id: search.plan,
      period: search.period ?? 'month',
    }
  }

  const planId = subscription.plan.id
  if (search.plan) {
    const action = getPlanAction(subscription, search)
    if (action === 'renew' && !subscription.can_renew) return undefined
    return {
      action,
      plan_id: search.plan,
      period:
        action === 'convert' && search.period
          ? search.period
          : subscription.period,
    }
  }

  if (search.action === 'renew' && subscription.can_renew) {
    return { action: 'renew', plan_id: planId, period: subscription.period }
  }
  const firstLonger = subscription.convert_periods?.[0]
  if (search.action === 'convert' && firstLonger) {
    const requested = search.period
    return {
      action: 'convert',
      plan_id: planId,
      period:
        requested && subscription.convert_periods?.includes(requested)
          ? requested
          : firstLonger,
    }
  }
  return undefined
}
