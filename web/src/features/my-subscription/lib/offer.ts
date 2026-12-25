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
  getAvailablePeriods,
  getPeriodSaving,
  getPeriodSavingPercent,
  getPlanPrice,
  getPlanToneClass,
  localizedField,
  type PlanPeriod,
  type PublicPlan,
} from '@/features/plans'

import type { MySubscription, VipInfo } from '../types'

export type PeriodOption = {
  period: PlanPeriod
  /** US dollars; null when the plan has left the shop but can be renewed. */
  price: number | null
  saving: number
  savingPercent: number
}

/** What a checkout is about, before the server has priced it. */
export type Offer = {
  title: string
  toneClassName: string
  options: PeriodOption[]
  /** Left out for VIP and for plans that are no longer on sale. */
  item?: PublicPlan
  description?: string
}

function getOptions(
  priced: Parameters<typeof getPlanPrice>[0] | undefined,
  periods: readonly PlanPeriod[]
): PeriodOption[] {
  return periods.map((period) => ({
    period,
    price: priced ? getPlanPrice(priced, period) : null,
    saving: priced ? getPeriodSaving(priced, period) : 0,
    savingPercent: priced ? getPeriodSavingPercent(priced, period) : 0,
  }))
}

/**
 * A plan on offer. Its holder can only stay with the period they have or move
 * to a longer one; everyone else chooses freely.
 */
export function getPlanOffer(input: {
  plans: PublicPlan[]
  planId: number
  subscription?: MySubscription | null
  language: string
}): Offer {
  const { plans, planId, language } = input
  const index = plans.findIndex((entry) => entry.plan.id === planId)
  const item: PublicPlan | undefined = plans[index]
  const held =
    input.subscription?.plan.id === planId ? input.subscription : undefined
  let periods = item ? getAvailablePeriods([item.plan]) : []
  if (held) {
    periods = [
      ...(held.can_renew ? [held.period] : []),
      ...(held.convert_periods ?? []),
    ]
  }
  return {
    title: localizedField(item?.plan ?? held?.plan, 'title', language),
    toneClassName: getPlanToneClass(Math.max(0, index), plans.length),
    options: getOptions(item?.plan, periods),
    item,
  }
}

export function getVipOffer(input: {
  vip: VipInfo
  language: string
  fallbackTitle: string
}): Offer {
  const { vip, language } = input
  return {
    title: localizedField(vip, 'name', language) || input.fallbackTitle,
    description: localizedField(vip, 'description', language),
    toneClassName: getPlanToneClass(2, 3),
    options: getOptions(vip, getAvailablePeriods([vip])),
  }
}
