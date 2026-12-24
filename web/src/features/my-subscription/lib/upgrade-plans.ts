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
import type { PublicPlan } from '@/features/plans'

import type { MySubscription } from '../types'

/** Higher plans only, priced for the period the user already pays for. */
export function getUpgradePlans(
  plans: PublicPlan[],
  subscription: MySubscription
): PublicPlan[] {
  const { period } = subscription
  return plans
    .filter(
      (item) =>
        item.plan.level_rank > subscription.plan.level_rank &&
        item.plan.period_prices[period]?.enabled
    )
    .map((item) => ({
      ...item,
      plan: {
        ...item.plan,
        period_prices: { [period]: item.plan.period_prices[period] },
      },
    }))
}
