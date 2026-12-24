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

import { getSubscriptionBadgeKind } from '../lib/eligibility'
import { localizedField, pickLocalized } from '../lib/localized'
import { getPeriodSavingPercent } from '../lib/pricing'
import { resolvePlanSelection } from '../lib/selection'
import type { Plan } from '../types'

function plan(overrides: Partial<Plan>): Plan {
  return {
    id: 1,
    title: '入门版',
    i18n: null,
    level_rank: 1,
    recommended: false,
    enabled: true,
    sort_order: 0,
    period_prices: {
      month: { price: 10, enabled: true },
      quarter: { price: 27, enabled: true },
      year: { price: 96, enabled: false },
    },
    window_5h_quota: 0,
    window_week_quota: 0,
    window_month_quota: 0,
    max_concurrency: 0,
    rpm: 0,
    all_models: true,
    ...overrides,
  }
}

describe('localizedField', () => {
  const source = plan({
    i18n: {
      en: { title: 'Starter', subtitle: ' ' },
      'zh-TW': { title: '入門版' },
    },
    subtitle: '副标题',
  })

  it('reads the interface language and falls back to the main field', () => {
    expect(localizedField(source, 'title', 'en')).toBe('Starter')
    expect(localizedField(source, 'title', 'zhTW')).toBe('入門版')
    expect(localizedField(source, 'title', 'fr')).toBe('入门版')
    expect(localizedField(source, 'subtitle', 'en')).toBe('副标题')
    expect(localizedField(source, 'description', 'en')).toBe('')
    expect(localizedField(null, 'title', 'en')).toBe('')
  })

  it('reads several fields at once', () => {
    expect(pickLocalized(source, ['title', 'subtitle'], 'en')).toEqual({
      title: 'Starter',
      subtitle: '副标题',
    })
  })
})

describe('getPeriodSavingPercent', () => {
  it('compares with paying monthly, only for periods on sale', () => {
    expect(getPeriodSavingPercent(plan({}), 'month')).toBe(0)
    expect(getPeriodSavingPercent(plan({}), 'quarter')).toBe(10)
    expect(getPeriodSavingPercent(plan({}), 'year')).toBe(0)
  })
})

describe('resolvePlanSelection', () => {
  const plans = [
    plan({ id: 1, level_rank: 1 }),
    plan({ id: 2, level_rank: 2, recommended: true }),
    plan({ id: 3, level_rank: 3 }),
  ]

  it('fills the recommended plan and shows only periods on sale', () => {
    const selection = resolvePlanSelection({ plans, period: 'year' })
    expect(selection.periods).toEqual(['month', 'quarter'])
    expect(selection.period).toBe('month')
    expect(selection.primaryId).toBe(2)
    expect([...selection.selectable]).toEqual([1, 2, 3])
  })

  it('rules out downgrades and leads a subscriber upwards', () => {
    const selection = resolvePlanSelection({
      plans: [plans[0], { ...plans[1], recommended: false }, plans[2]],
      period: 'month',
      currentPlanId: 2,
      currentRank: 2,
    })
    expect([...selection.selectable]).toEqual([2, 3])
    expect(selection.primaryId).toBe(3)
  })
})

describe('getSubscriptionBadgeKind', () => {
  const own = { plan_id: 1, level_rank: 1, models: ['basic'] }

  it('needs at least one plan before a model counts as covered', () => {
    expect(
      getSubscriptionBadgeKind('a', { eligible: true, plan_ids: [1] }, null)
    ).toBe('eligible')
    expect(
      getSubscriptionBadgeKind('a', { eligible: true, plan_ids: [] }, null)
    ).toBe('balance')
    expect(getSubscriptionBadgeKind('a', undefined, null)).toBe('balance')
  })

  it('compares with the plan the user holds', () => {
    expect(
      getSubscriptionBadgeKind('basic', { eligible: true, plan_ids: [1] }, own)
    ).toBe('mine')
    expect(
      getSubscriptionBadgeKind('pro', { eligible: true, plan_ids: [2] }, own)
    ).toBe('upgrade')
    expect(getSubscriptionBadgeKind('video', { eligible: false }, own)).toBe(
      'balance'
    )
  })
})
