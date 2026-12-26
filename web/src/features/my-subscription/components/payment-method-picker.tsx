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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { buttonVariants } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { formatQuotaAsMoney } from '@/features/plans'
import { getPaymentIcon } from '@/features/wallet/lib'
import { cn } from '@/lib/utils'

import { useDisplayLocale } from '../hooks/use-display-locale'
import type { CheckoutMethod, Quote } from '../types'

/** Balance or one online method. A purchase is never split between them. */
export function PaymentMethodPicker(props: {
  quote: Quote
  value?: string
  onChange: (type: string) => void
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const { quote } = props
  const methods = quote.methods ?? []
  const missing = quote.amount_quota - quote.balance

  const getNote = (method: CheckoutMethod) => {
    if (method.type === 'balance') {
      const amount = formatQuotaAsMoney(quote.balance, { locale })
      return quote.balance_enough
        ? t('You have {{amount}}', { amount })
        : t('You have {{amount}}, {{missing}} short', {
            amount,
            missing: formatQuotaAsMoney(missing, { locale }),
          })
    }
    if (method.charge && method.currency) {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: method.currency,
      }).format(method.charge)
    }
    if (method.type === 'stripe') return t('By card, on the Stripe page')
    return t('On its own payment page')
  }

  return (
    <div className='flex flex-col gap-3'>
      <RadioGroup
        value={props.value ?? null}
        onValueChange={(value) => props.onChange(String(value))}
        disabled={props.disabled}
        aria-label={t('Payment Method')}
        className='gap-0 border-b'
      >
        {methods.map((method) => {
          const isBalance = method.type === 'balance'
          return (
            <Label
              key={method.type}
              className='flex min-h-12 items-center gap-3 border-t py-2 text-sm font-normal'
            >
              <span aria-hidden='true' className='flex size-5 shrink-0'>
                {getPaymentIcon(
                  isBalance ? undefined : method.type.replace(/^epay:/, ''),
                  'size-5'
                )}
              </span>
              <span className='max-w-1/2 shrink-0 font-semibold break-words'>
                {isBalance ? t('Balance') : t(method.name)}
              </span>{' '}
              <span className='ms-auto min-w-0 text-end text-xs tabular-nums'>
                {getNote(method)}
              </span>
              <RadioGroupItem
                value={method.type}
                disabled={isBalance && !quote.balance_enough}
              />
            </Label>
          )
        })}
      </RadioGroup>
      {!quote.balance_enough && !props.value && (
        <p className='text-xs'>
          {t('No online payment is available. Top up your balance first.')}{' '}
          <Link
            to='/wallet'
            className={cn(
              buttonVariants({ variant: 'link' }),
              'h-auto min-h-0 p-0 text-xs'
            )}
          >
            {t('Top up')}
          </Link>
        </p>
      )}
    </div>
  )
}
