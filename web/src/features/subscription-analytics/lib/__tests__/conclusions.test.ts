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

import { getConclusionText } from '../conclusions'

/** Fills the English source text like i18next, and fails on a missing value. */
const t = ((key: string, params: Record<string, unknown> = {}) =>
  key.replaceAll(/\{\{(\w+)\}\}/g, (_match, name: string) => {
    if (!(name in params)) throw new Error(`Missing parameter: ${name}`)
    return String(params[name])
  })) as unknown as TFunction

describe('analytics conclusions', () => {
  it.each([
    ['plan_negative_margin', { plan: 'Pro', rate: '-12.3%' }],
    ['expiry_concentration', { count: 8, share: '40%' }],
    ['low_renewal_rate', { rate: '20%' }],
    ['channel_concentration', { channel: 'Main', share: '91%' }],
    ['loss_users', { count: 3 }],
    ['frequent_window_hits', { count: 5 }],
    ['revenue_growth', { rate: '10%' }],
    ['revenue_drop', { rate: '10%' }],
    ['healthy_margin', { rate: '45%' }],
  ])('words %s with every value of the contract', (code, params) => {
    const text = getConclusionText(t, { level: 'info', code, params })
    for (const value of Object.values(params)) {
      expect(text).toContain(String(value))
    }
  })

  it('says so when there is no data', () => {
    expect(
      getConclusionText(t, { level: 'info', code: 'no_data', params: null })
    ).toBe('There is not enough data for a conclusion yet.')
  })

  it('names a rule it does not know instead of hiding it', () => {
    expect(
      getConclusionText(t, { level: 'warning', code: 'new_rule', params: {} })
    ).toContain('new_rule')
  })
})
