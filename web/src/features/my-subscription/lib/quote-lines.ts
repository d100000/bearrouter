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
import type { Quote } from '../types'

export type QuoteLine = {
  key: string
  /** i18n key of the label. */
  labelKey: string
  value: number
  kind: 'price' | 'deduction' | 'multiplier'
}

/**
 * The calculation behind a quote, one line per step, in the order a reader
 * would work it out. The amount due is not a line: it is the result.
 *
 * Upgrade: (new − old) × remaining periods. Period change: new − unexpired
 * paid amount. Everything else costs the listed price.
 */
export function buildQuoteLines(quote: Quote): QuoteLine[] {
  const newPrice: QuoteLine = {
    key: 'new-price',
    labelKey: 'Price',
    value: quote.new_price,
    kind: 'price',
  }

  switch (quote.action) {
    case 'upgrade':
      return [
        { ...newPrice, labelKey: 'New plan, per period' },
        {
          key: 'old-price',
          labelKey: 'Current plan, per period',
          value: quote.old_price,
          kind: 'deduction',
        },
        {
          key: 'remaining-periods',
          labelKey: 'Remaining periods, including the current one',
          value: quote.remaining_periods,
          kind: 'multiplier',
        },
      ]
    case 'convert':
      return [
        { ...newPrice, labelKey: 'New period' },
        {
          key: 'paid-unexpired',
          labelKey: 'Already paid for unexpired periods',
          value: quote.paid_unexpired,
          kind: 'deduction',
        },
      ]
    default:
      return [newPrice]
  }
}

/** Balance first when it covers the amount, otherwise the first online method. */
export function getDefaultPaymentMethod(quote: Quote): string | undefined {
  const methods = quote.methods ?? []
  const usable = methods.filter(
    (method) => method.type !== 'balance' || quote.balance_enough
  )
  return (
    usable.find((method) => method.type === 'balance')?.type ?? usable[0]?.type
  )
}
