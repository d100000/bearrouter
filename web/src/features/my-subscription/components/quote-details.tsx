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
import { useTranslation } from 'react-i18next'

import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { formatNumber } from '@/lib/format'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDate } from '../lib/format'
import { buildQuoteLines, type QuoteLine } from '../lib/quote-lines'
import type { Quote } from '../types'

/** The calculation line by line, the amount due and what it buys. */
export function QuoteDetails(props: { quote: Quote }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const { quote } = props

  const formatValue = (line: QuoteLine) => {
    if (line.kind === 'multiplier') {
      return `× ${formatNumber(line.value, locale)}`
    }
    const amount = formatBillingCurrencyFromUSD(line.value, { locale })
    return line.kind === 'deduction' ? `− ${amount}` : amount
  }

  return (
    <div className='flex flex-col gap-4'>
      <dl className='flex flex-col gap-3 text-sm tabular-nums'>
        {buildQuoteLines(quote).map((line) => (
          <div
            key={line.key}
            className='flex items-baseline justify-between gap-6'
          >
            <dt className='text-muted-foreground'>{t(line.labelKey)}</dt>
            <dd className='shrink-0 text-end'>{formatValue(line)}</dd>
          </div>
        ))}
        <div className='border-line flex items-baseline justify-between gap-6 border-t pt-4'>
          <dt>{t('Amount due')}</dt>
          <dd className='type-heading-xs text-end'>
            {formatBillingCurrencyFromUSD(quote.amount, { locale })}
          </dd>
        </div>
        <div className='flex items-baseline justify-between gap-6'>
          <dt className='text-muted-foreground'>
            {quote.action === 'upgrade'
              ? t('Expires on')
              : t('New expiry date')}
          </dt>
          <dd className='text-end'>{formatDate(quote.new_end, locale)}</dd>
        </div>
      </dl>
      {quote.action === 'upgrade' && (
        <p className='text-warning text-xs'>
          {t(
            'The upgrade takes effect at once and the expiry date stays the same. The current period counts as a full period.'
          )}
        </p>
      )}
      {quote.action === 'convert' && (
        <p className='text-warning text-xs'>
          {t(
            'The new period starts from the beginning of your current period, not from today.'
          )}
        </p>
      )}
    </div>
  )
}
