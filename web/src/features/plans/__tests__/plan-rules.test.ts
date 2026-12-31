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

import type { PricingModel } from '@/features/pricing/types'

import { getPlanChoice } from '../lib/choice'
import { getSubscriptionBadgeKind } from '../lib/eligibility'
import { countTasks, getTaskCost } from '../lib/estimates'
import { localizedField, pickLocalized } from '../lib/localized'
import {
  getBestQuotaSaving,
  getPeriodSavingPercent,
  getQuotaMultiple,
  getQuotaSaving,
} from '../lib/pricing'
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
    expect(localizedField(source, 'subtitle', 'en')).toBe('副标题')
    expect(localizedField(source, 'description', 'en')).toBe('')
    expect(localizedField(null, 'title', 'en')).toBe('')
  })

  it('shows a reader of another language the English copy before the main field', () => {
    expect(localizedField(source, 'title', 'fr')).toBe('Starter')
    expect(localizedField(source, 'title', 'ja')).toBe('Starter')
    expect(localizedField(source, 'subtitle', 'fr')).toBe('副标题')
    expect(localizedField(plan({}), 'title', 'fr')).toBe('入门版')
  })

  it('shows a Chinese reader the main field, not the English copy', () => {
    const englishOnly = plan({ i18n: { en: { title: 'Starter' } } })
    expect(localizedField(englishOnly, 'title', 'zhTW')).toBe('入门版')
    expect(localizedField(englishOnly, 'title', 'zhCN')).toBe('入门版')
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

describe('getQuotaSaving', () => {
  // 500000 quota units are one US dollar.
  const worth36 = plan({
    window_month_quota: 500000 * 36,
    period_prices: {
      month: { price: 9.9, enabled: true },
      year: { price: 94.8, enabled: true },
      quarter: { price: 26.7, enabled: false },
    },
  })

  it('compares the monthly quota with the price of one month of the period', () => {
    // $36 for $9.9 is 27.5% of its worth, $36 for $7.9 is 21.9%.
    expect(getQuotaSaving(worth36, 'month')).toEqual({
      percent: 72,
      tenths: 2.8,
    })
    expect(getQuotaSaving(worth36, 'year')).toEqual({
      percent: 78,
      tenths: 2.2,
    })
  })

  it('says nothing for an unlimited quota, a period not on sale, or a quota worth no more than the price', () => {
    expect(getQuotaSaving(plan({}), 'month')).toBeNull()
    expect(getQuotaSaving(worth36, 'quarter')).toBeNull()
    expect(
      getQuotaSaving(plan({ window_month_quota: 500000 * 9 }), 'month')
    ).toBeNull()
  })
})

describe('getQuotaMultiple', () => {
  const withWindows = (rank: number, windows: [number, number, number]) =>
    plan({
      level_rank: rank,
      window_5h_quota: windows[0],
      window_week_quota: windows[1],
      window_month_quota: windows[2],
    })
  const low = withWindows(1, [50, 199, 500])

  it('takes the window that grows least, rounded down', () => {
    const high = withWindows(2, [200, 1000, 2000])
    expect(getQuotaMultiple(high, [high, low])).toEqual({ base: low, times: 4 })
    const uneven = withWindows(2, [200, 1000, 1890])
    expect(getQuotaMultiple(uneven, [low, uneven])?.times).toBe(3.7)
  })

  it('leaves out the windows of the higher plan that have no limit', () => {
    const high = withWindows(2, [0, 0, 2000])
    expect(getQuotaMultiple(high, [low, high])?.times).toBe(4)
  })

  it('says nothing for the lowest plan, a quota no larger, or no limit to measure', () => {
    const same = withWindows(2, [50, 1000, 2000])
    const unlimited = withWindows(3, [0, 0, 0])
    const plans = [low, same, unlimited]
    expect(plans.map((item) => getQuotaMultiple(item, plans))).toEqual([
      null,
      null,
      null,
    ])
    expect(
      getQuotaMultiple(same, [unlimited, { ...same, level_rank: 4 }])
    ).toBe(null)
  })
})

describe('getBestQuotaSaving', () => {
  // 500000 quota units are one US dollar.
  const worth36 = plan({ window_month_quota: 500000 * 36 })

  it('takes the best plan and period on sale, and rounds against the plan', () => {
    // $36 of quota for $9 a month when paid quarterly: a quarter of the price.
    expect(getBestQuotaSaving([plan({}), worth36])).toEqual({
      percent: 75,
      tenths: 2.5,
    })
    // $36 for $9.9 is 27.5% of the price: 72% off, not 73, and 2.8 tenths.
    const monthlyOnly = plan({
      window_month_quota: 500000 * 36,
      period_prices: { month: { price: 9.9, enabled: true } },
    })
    expect(getBestQuotaSaving([monthlyOnly])).toEqual({
      percent: 72,
      tenths: 2.8,
    })
    // Exactly a fifth of the price stays 2 tenths, whatever the float says.
    const fifth = plan({
      window_month_quota: 500000 * 50,
      period_prices: { month: { price: 10, enabled: true } },
    })
    expect(getBestQuotaSaving([fifth])).toEqual({ percent: 80, tenths: 2 })
  })

  it('makes no claim when no plan gives more quota than it costs', () => {
    expect(getBestQuotaSaving([])).toBeNull()
    expect(getBestQuotaSaving([plan({})])).toBeNull()
    expect(
      getBestQuotaSaving([plan({ window_month_quota: 500000 * 9 })])
    ).toBeNull()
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

describe('getTaskCost', () => {
  // One dollar per million input tokens, five for output, a tenth for cached.
  const model = {
    model_name: 'm',
    quota_type: 0,
    model_ratio: 0.5,
    completion_ratio: 5,
    cache_ratio: 0.1,
  } as PricingModel
  const task = { input: 40_000, cached: 160_000, output: 8000 }

  it('adds up new, cached and output tokens at their own price', () => {
    expect(getTaskCost(model, task)).toBeCloseTo(0.04 + 0.016 + 0.04)
  })

  it('reads the price of tiered models from their expression', () => {
    const tiered = {
      ...model,
      billing_mode: 'tiered_expr',
      billing_expr: 'tier("base", p * 1 + c * 5 + cr * 0.1)',
    } as PricingModel
    expect(getTaskCost(tiered, task)).toBeCloseTo(0.096)
  })

  it('gives no number for models that charge by the request', () => {
    expect(getTaskCost({ ...model, quota_type: 1 }, task)).toBeNull()
  })

  it('rounds down, so it never promises more than the quota covers', () => {
    expect(countTasks(10, 3)).toBe(3)
    expect(countTasks(1, 0.00008)).toBe(12_500)
    expect(countTasks(100, 0.0081)).toBe(12_300)
  })
})

describe('getPlanChoice', () => {
  const plans = [1, 2, 3].map((id) => ({
    plan: plan({
      id,
      level_rank: id,
      recommended: id === 2,
      period_prices: {
        month: { price: id * 10, enabled: true },
        year: { price: id * 96, enabled: id !== 3 },
      },
    }),
    models: [],
    model_count: 0,
  }))

  it('starts with the recommended plan and the period that saves most', () => {
    expect(getPlanChoice({ plans })).toMatchObject({
      item: { plan: { id: 2 } },
      period: 'year',
      price: 192,
      saving: 48,
      action: 'new',
    })
  })

  it('falls back to a period the asked plan is sold for', () => {
    expect(getPlanChoice({ plans, planId: 3, period: 'year' })).toMatchObject({
      period: 'month',
      price: 30,
      saving: 0,
    })
  })

  it('tells holders of a plan what choosing another one means', () => {
    const held = { plans, currentPlanId: 2, currentRank: 2 }
    const getAction = (planId: number) =>
      getPlanChoice({ ...held, planId, period: 'month' })?.action
    expect([1, 2, 3].map(getAction)).toEqual(['none', 'renew', 'upgrade'])
  })
})
