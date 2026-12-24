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
import { describe, expect, it } from 'vitest'

import { filterBySubscription } from '../lib/filters'
import type { PricingModel } from '../types'

function model(name: string, planIds: number[]): PricingModel {
  return {
    model_name: name,
    quota_type: 0,
    model_ratio: 1,
    completion_ratio: 1,
    subscription: { eligible: planIds.length > 0, plan_ids: planIds },
  } as PricingModel
}

const models = [model('basic', [1, 2]), model('pro', [2]), model('video', [])]
const names = (result: PricingModel[]) => result.map((item) => item.model_name)

describe('filterBySubscription', () => {
  it('separates models on a plan from models that need the balance', () => {
    expect(names(filterBySubscription(models, 'all'))).toEqual([
      'basic',
      'pro',
      'video',
    ])
    expect(names(filterBySubscription(models, 'eligible'))).toEqual([
      'basic',
      'pro',
    ])
    expect(names(filterBySubscription(models, 'balance'))).toEqual(['video'])
  })

  it('separates what a subscriber has from what an upgrade adds', () => {
    const own = { plan_id: 1, level_rank: 1, models: ['basic'] }
    expect(names(filterBySubscription(models, 'mine', own))).toEqual(['basic'])
    expect(names(filterBySubscription(models, 'upgrade', own))).toEqual(['pro'])
    expect(names(filterBySubscription(models, 'eligible', own))).toEqual([
      'basic',
      'pro',
    ])
  })
})
