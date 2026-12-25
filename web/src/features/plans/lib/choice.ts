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
import type { PlanPeriod, PublicPlan } from '../types'
import {
  getAvailablePeriods,
  getDefaultPeriod,
  getPeriodSaving,
  getPlanPrice,
} from './pricing'
import { resolvePlanSelection } from './selection'

export type PlanChoiceInput = {
  plans: PublicPlan[]
  /** What the address asks for; both may be left out or be out of date. */
  planId?: number
  period?: PlanPeriod
  currentPlanId?: number
  currentRank?: number
}

export type PlanChoice = {
  item: PublicPlan
  index: number
  periods: PlanPeriod[]
  period: PlanPeriod
  /** US dollars for the whole period; null when the plan is not on sale. */
  price: number | null
  saving: number
  action: 'new' | 'renew' | 'upgrade' | 'none'
}

/** The one plan and period the page is about. */
export function getPlanChoice(input: PlanChoiceInput): PlanChoice | undefined {
  const { plans, currentPlanId, currentRank } = input
  const allPlans = plans.map((entry) => entry.plan)
  const { primaryId } = resolvePlanSelection({
    plans: allPlans,
    period: input.period ?? 'month',
    currentPlanId,
    currentRank,
  })
  const asked = plans.findIndex((entry) => entry.plan.id === input.planId)
  const index =
    asked >= 0
      ? asked
      : Math.max(
          0,
          plans.findIndex((entry) => entry.plan.id === primaryId)
        )
  const item = plans[index]
  if (!item) return undefined

  const { plan } = item
  const periods = getAvailablePeriods([plan])
  const period =
    input.period && periods.includes(input.period)
      ? input.period
      : getDefaultPeriod(plan)
  const { selectable } = resolvePlanSelection({
    plans: allPlans,
    period,
    currentPlanId,
    currentRank,
  })
  let action: PlanChoice['action'] = 'new'
  if (!selectable.has(plan.id)) action = 'none'
  else if (plan.id === currentPlanId) action = 'renew'
  else if (currentRank !== undefined) action = 'upgrade'

  return {
    item,
    index,
    periods,
    period,
    price: getPlanPrice(plan, period),
    saving: getPeriodSaving(plan, period),
    action,
  }
}
