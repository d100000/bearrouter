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
import type { ReactNode } from 'react'

import { usePricingData } from '@/features/pricing/hooks/use-pricing-data'
import { getCurrencyDisplay } from '@/lib/currency'
import { getLobeIcon } from '@/lib/lobe-icon'

import {
  CODING_TASK,
  countTasks,
  getTaskCost,
  QUESTION,
  type TaskSize,
} from '../lib/estimates'
import type { PublicPlan } from '../types'

/** So many popular models stand for the rest where there is little room. */
export const SAMPLE_MODELS = 3

export type PlanModelRow = {
  name: string
  /** Who makes the model; null when the site does not say. */
  vendor: string | null
  icon: ReactNode
  /** How often the monthly quota covers the task; null when unknown. */
  questions: number | null
  codingTasks: number | null
}

type PlanModels = Pick<PublicPlan, 'plan' | 'models'>

/**
 * The models of a plan with what a month is good for: in the order the site
 * recommends, or else the most requested first.
 */
export function usePlanEstimates(item: PlanModels): PlanModelRow[] {
  return usePlanEstimator()(item)
}

/** The same for several plans at once. */
export function usePlanEstimator(): (item: PlanModels) => PlanModelRow[] {
  const { models, modelOrder } = usePricingData()
  const pricing = new Map(models.map((model) => [model.model_name, model]))
  const recommended = modelOrder?.recommended ?? []
  const ranked =
    recommended.length > 0 ? recommended : (modelOrder?.requests ?? [])
  const order = new Map(ranked.map((name, index) => [name, index]))

  return (item) => {
    const budget =
      item.plan.window_month_quota / getCurrencyDisplay().config.quotaPerUnit
    return [...item.models]
      .sort(
        (a, b) =>
          (order.get(a) ?? order.size) - (order.get(b) ?? order.size) ||
          a.localeCompare(b)
      )
      .map((name) => {
        const model = pricing.get(name)
        const icon = model?.icon || model?.vendor_icon
        const count = (task: TaskSize) => {
          const cost = model && getTaskCost(model, task)
          return cost && budget > 0 ? countTasks(budget, cost) : null
        }
        return {
          name,
          vendor: model?.vendor_name || null,
          icon: icon ? getLobeIcon(icon, 18) : null,
          questions: count(QUESTION),
          codingTasks: count(CODING_TASK),
        }
      })
  }
}
