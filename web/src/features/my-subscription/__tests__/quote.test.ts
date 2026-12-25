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
import { describe, expect, test } from 'vitest'

import { getDefaultPaymentMethod, getQuoteFormula } from '../lib/quote'
import type { Quote } from '../types'
import { makeQuote } from './fixtures'

const t = ((key: string, values: Record<string, unknown>) =>
  key.replaceAll(/{{(\w+)}}/g, (_, name: string) =>
    String(values[name])
  )) as TFunction

function readFormula(quote: Partial<Quote>) {
  return getQuoteFormula(makeQuote(quote), (amount) => `$${amount}`, t)
}

describe('quote formula', () => {
  test('a new subscription costs its price, so there is nothing to explain', () => {
    expect(readFormula({})).toBeUndefined()
  })

  test('an upgrade takes off the old price and multiplies by the periods left', () => {
    expect(
      readFormula({
        action: 'upgrade',
        new_price: 200,
        old_price: 60,
        remaining_periods: 3,
      })
    ).toBe('($200 − $60) × unexpired periods: 3')
  })

  test('a longer period takes off what is already paid', () => {
    expect(
      readFormula({ action: 'convert', new_price: 600, paid_unexpired: 60 })
    ).toBe('$600 − $60 already paid for unexpired periods')
  })
})

describe('default payment method', () => {
  test('is the balance when it covers the amount', () => {
    expect(getDefaultPaymentMethod(makeQuote({ balance_enough: true }))).toBe(
      'balance'
    )
  })

  test('is the first online method when the balance is too low', () => {
    expect(getDefaultPaymentMethod(makeQuote())).toBe('alipay')
  })

  test('is missing when only a too low balance is offered', () => {
    expect(
      getDefaultPaymentMethod(
        makeQuote({ methods: [{ type: 'balance', name: 'Balance' }] })
      )
    ).toBeUndefined()
  })
})
