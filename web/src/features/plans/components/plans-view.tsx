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
import { useMediaQuery } from '@/hooks/use-media-query'

import { getPlanChoice } from '../lib/choice'
import type { PlanPeriod, PublicPlan } from '../types'
import { PlansDesktop, type PlansVariant } from './plans-desktop'
import { PlansPhone } from './plans-phone'

/** What has been chosen; anything left out takes the best default. */
export type PlansSearch = { plan?: number; period?: PlanPeriod }

/** The plans as cards to choose from, with all that belongs to the choice. */
export function PlansView(props: {
  plans: PublicPlan[]
  value: PlansSearch
  onChange: (value: PlansSearch) => void
  /** The plan the user holds, and its level: lower plans cannot be bought. */
  currentPlanId?: number
  currentRank?: number
  variant?: PlansVariant
}) {
  const isPhone = useMediaQuery('(max-width: 767px)')
  const { plans, currentPlanId, currentRank } = props
  const choice = getPlanChoice({
    plans,
    planId: props.value.plan,
    period: props.value.period,
    currentPlanId,
    currentRank,
  })
  if (!choice) return null
  // Every plan can be bought where it stands, for the period that is shown.
  const choices = plans.flatMap(
    (item) =>
      getPlanChoice({
        plans,
        planId: item.plan.id,
        period: choice.period,
        currentPlanId,
        currentRank,
      }) ?? []
  )
  const View = isPhone ? PlansPhone : PlansDesktop

  return (
    <View
      plans={plans}
      choice={choice}
      choices={choices}
      currentPlanId={currentPlanId}
      onPlanChange={(plan) => props.onChange({ plan, period: choice.period })}
      onPeriodChange={(period) =>
        props.onChange({ plan: choice.item.plan.id, period })
      }
      variant={props.variant}
    />
  )
}
