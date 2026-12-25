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

import type { Quote } from '../types'

/**
 * How the amount due comes about, as a sum the buyer can check. Undefined when
 * it is simply the listed price.
 *
 * Upgrade: (new − old) × unexpired periods. Period change: new − what was paid
 * for unexpired periods.
 */
export function getQuoteFormula(
  quote: Quote,
  format: (amount: number) => string,
  t: TFunction
): string | undefined {
  if (quote.action === 'upgrade') {
    return t('({{new}} − {{old}}) × unexpired periods: {{periods}}', {
      new: format(quote.new_price),
      old: format(quote.old_price),
      periods: quote.remaining_periods,
    })
  }
  if (quote.action === 'convert') {
    return t('{{new}} − {{paid}} already paid for unexpired periods', {
      new: format(quote.new_price),
      paid: format(quote.paid_unexpired),
    })
  }
  return undefined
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
