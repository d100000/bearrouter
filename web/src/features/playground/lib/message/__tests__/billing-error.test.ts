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
import { createInstance } from 'i18next'
import { beforeEach, describe, expect, test } from 'vitest'

import { useSystemConfigStore } from '@/stores/system-config-store'

import type { ApiErrorMetadata } from '../../../types'
import { getBillingError } from '../billing-error'

const i18n = createInstance()
await i18n.init({ lng: 'en', nsSeparator: false, keySeparator: false })

function explain(
  code: string | null,
  metadata: ApiErrorMetadata = {},
  hasSubscription = true
) {
  return getBillingError({
    code,
    metadata,
    model: 'gpt-5',
    hasSubscription,
    t: i18n.t,
    locale: 'en-US',
  })
}

beforeEach(() => {
  useSystemConfigStore.setState(useSystemConfigStore.getInitialState(), true)
})

describe('billing error', () => {
  test('a model outside the plan names both and offers balance usage first', () => {
    const error = explain('model_not_in_plan', { plan: 'Lite' })

    expect(error?.text).toContain('Model gpt-5 is available')
    expect(error?.text).toContain('“Lite”')
    expect(error?.actions.map((action) => action.labelKey)).toEqual([
      'Turn on Balance usage',
      'Upgrade plan',
    ])
  })

  test.each([
    ['5h', '5-hour'],
    ['week', 'weekly'],
    ['month', 'monthly'],
  ])('a used up %s window is called %s', (window, name) => {
    expect(
      explain('quota_window_exhausted', { window, reset_at: 1_788_840_000 })
        ?.text
    ).toMatch(new RegExp(`^Your ${name} subscription quota .*2026`))
  })

  test('a low balance shows the reason and the amount', () => {
    const error = explain('insufficient_balance', {
      reason: 'quota_exhausted',
      balance: 5000,
    })

    expect(error?.text).toContain('(reason: subscription quota used up)')
    expect(error?.text).toContain('$0.01')
    expect(error?.actions[0].to).toBe('/wallet')
  })

  test('a low balance also offers the plans to someone without one', () => {
    const actions = explain('insufficient_balance', {}, false)?.actions

    expect(actions?.map((action) => action.to)).toEqual([
      '/wallet',
      '/subscription',
    ])
  })

  test('a limit of 0 reads as unlimited', () => {
    expect(explain('rate_limited', { concurrency: 5, rpm: 0 })?.text).toContain(
      '5 concurrent requests and unlimited requests per minute'
    )
  })

  test.each([
    ['balance_only_model', '/subscription'],
    ['balance_daily_limit', '/subscription'],
    ['key_model_restricted', '/keys'],
    ['model_not_found', '/pricing'],
  ])('%s leads to %s', (code, to) => {
    expect(explain(code)?.actions[0].to).toBe(to)
  })

  test.each(['model_price_error', '', null])(
    'leaves other errors (%s) to the generic message',
    (code) => {
      expect(explain(code)).toBeNull()
    }
  )
})
