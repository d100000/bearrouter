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
import { describe, expect, test } from 'vitest'

import { buildQuoteLines, getDefaultPaymentMethod } from '../lib/quote-lines'
import { makeQuote } from './fixtures'

function readLines(...args: Parameters<typeof buildQuoteLines>) {
  return buildQuoteLines(...args).map((line) => [line.kind, line.value])
}

describe('quote lines', () => {
  test('a new subscription shows only its price', () => {
    expect(readLines(makeQuote())).toEqual([['price', 60]])
  })

  test('an upgrade takes off the old price and multiplies by the periods left', () => {
    expect(
      readLines(
        makeQuote({
          action: 'upgrade',
          new_price: 200,
          old_price: 60,
          remaining_periods: 3,
        })
      )
    ).toEqual([
      ['price', 200],
      ['deduction', 60],
      ['multiplier', 3],
    ])
  })

  test('a longer period takes off what is already paid', () => {
    expect(
      readLines(
        makeQuote({ action: 'convert', new_price: 600, paid_unexpired: 60 })
      )
    ).toEqual([
      ['price', 600],
      ['deduction', 60],
    ])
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
