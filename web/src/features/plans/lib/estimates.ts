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
import { QUOTA_TYPE_VALUES } from '@/features/pricing/constants'
import { compileBillingExpression } from '@/features/pricing/lib/billing-expression/parser'
import { calculateTokenPrice } from '@/features/pricing/lib/price'
import { evalExprLocally } from '@/features/pricing/lib/tier-expr'
import type { PricingModel } from '@/features/pricing/types'

/** Tokens of one task: new input, input read from the cache, and output. */
export type TaskSize = { input: number; cached: number; output: number }

export const QUESTION: TaskSize = { input: 1000, cached: 0, output: 500 }
export const CODING_TASK: TaskSize = {
  input: 40_000,
  cached: 160_000,
  output: 8000,
}

const NO_EXTRA_TOKENS = {
  cacheReadTokens: 0,
  cacheCreateTokens: 0,
  cacheCreate1hTokens: 0,
  cacheCreate12hTokens: 0,
  imageTokens: 0,
  imageCacheTokens: 0,
  imageOutputTokens: 0,
  audioInputTokens: 0,
  audioOutputTokens: 0,
}

/**
 * What a task costs at the list price, in US dollars. Null for models that are
 * free, charge by the request or have a price that cannot be worked out here.
 */
export function getTaskCost(
  model: PricingModel,
  task: TaskSize
): number | null {
  let cost = 0
  if (model.billing_mode === 'tiered_expr') {
    const expression = model.billing_expr ?? ''
    const compiled = compileBillingExpression(expression)
    if (compiled.status !== 'ready') return null
    // Without a price of its own, input from the cache is ordinary input.
    const hasCachePrice = compiled.variables.has('cr')
    const result = evalExprLocally(
      expression,
      hasCachePrice ? task.input : task.input + task.cached,
      task.output,
      { ...NO_EXTRA_TOKENS, cacheReadTokens: hasCachePrice ? task.cached : 0 }
    )
    if (result.error || result.billingUnit === 'request') return null
    cost = result.cost
  } else {
    if (model.quota_type === QUOTA_TYPE_VALUES.REQUEST) return null
    const input = calculateTokenPrice(model, 'input', 1)
    const cached = calculateTokenPrice(model, 'cache', 1)
    cost =
      task.input * input +
      task.cached * (Number.isNaN(cached) ? input : cached) +
      task.output * calculateTokenPrice(model, 'output', 1)
  }
  return cost > 0 ? cost / 1_000_000 : null
}

/** How often a budget covers a cost, rounded down to three digits. */
export function countTasks(budget: number, cost: number): number {
  // The tiny extra keeps an exact 12,500 from arriving as 12,499.999….
  const count = Math.floor((budget / cost) * (1 + 1e-9))
  if (count < 1000) return count
  const step = 10 ** (Math.floor(Math.log10(count)) - 2)
  return Math.floor(count / step) * step
}
