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
import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'

import { proPlan } from '../../__tests__/plan-fixture'
import {
  formValuesToPlanPayload,
  getPlanFormSchema,
  planToFormValues,
} from '../plan-form'

const t = ((key: string) => key) as unknown as TFunction
const schema = getPlanFormSchema(t)

function issuesOf(values: unknown): string[] {
  const result = schema.safeParse(values)
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.path.join('.'))
}

describe('plan form', () => {
  it('sends an untouched plan back as it was', () => {
    const values = schema.parse(planToFormValues(proPlan))
    expect(formValuesToPlanPayload(values, proPlan).plan).toEqual({
      ...proPlan,
      i18n: {
        en: { title: 'Pro', subtitle: 'For daily work' },
        ja: { title: 'プロ' },
      },
    })
  })

  it('turns an entered amount into quota units and keeps 0 as unlimited', () => {
    const values = planToFormValues(proPlan)
    const { plan } = formValuesToPlanPayload(
      { ...values, window_5h_amount: 8, window_week_amount: 0 },
      proPlan
    )
    expect(plan.window_5h_quota).toBe(4_000_000)
    expect(plan.window_week_quota).toBe(0)
    expect(plan.window_month_quota).toBe(0)
  })

  it('drops a language whose fields were all cleared', () => {
    const values = planToFormValues(proPlan)
    const { plan } = formValuesToPlanPayload(
      {
        ...values,
        i18n: {
          en: { title: ' ', subtitle: '', description: '' },
          'zh-TW': { title: '專業版', subtitle: '', description: '' },
        },
      },
      proPlan
    )
    expect(plan.i18n).toEqual({
      'zh-TW': { title: '專業版' },
      ja: { title: 'プロ' },
    })
  })

  it('fills the base fields of a new plan and forgets models when all are allowed', () => {
    const { plan } = formValuesToPlanPayload({
      ...planToFormValues(),
      title: '基础版',
      models: ['gpt-5'],
      all_models: true,
      period_prices: {
        month: { price: 0, enabled: false },
        quarter: { price: 27, enabled: true },
        year: { price: 90, enabled: true },
      },
    })
    expect(plan).toMatchObject({
      price_amount: 27,
      currency: 'USD',
      duration_unit: 'month',
      duration_value: 1,
      quota_reset_period: 'never',
      total_amount: 0,
      upgrade_group: '',
      models: [],
    })
    expect(plan).not.toHaveProperty('id')
  })

  it('rejects a plan nobody could buy or use', () => {
    const values = planToFormValues(proPlan)
    const off = { price: 20, enabled: false }
    expect(issuesOf({ ...values, title: '  ' })).toEqual(['title'])
    expect(issuesOf({ ...values, models: [] })).toEqual(['models'])
    expect(
      issuesOf({
        ...values,
        period_prices: { month: off, quarter: off, year: off },
      })
    ).toEqual(['enabled'])
    expect(
      issuesOf({
        ...values,
        period_prices: {
          month: { price: 0, enabled: true },
          quarter: off,
          year: { price: 0, enabled: false },
        },
      })
    ).toEqual(['period_prices.month.price'])
    expect(issuesOf({ ...values, commission_ratio: 101 })).toEqual([
      'commission_ratio',
    ])
  })
})
