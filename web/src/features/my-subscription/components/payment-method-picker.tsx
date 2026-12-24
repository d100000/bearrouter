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
import type { Quote } from '../types'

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
  const balance = formatQuotaAsMoney(quote.balance, { locale })

  return (
    <fieldset className='flex flex-col gap-3'>
      <legend className='type-label mb-3'>{t('Payment Method')}</legend>
      <RadioGroup
        value={props.value ?? null}
        onValueChange={(value) => props.onChange(String(value))}
        disabled={props.disabled}
        aria-label={t('Payment Method')}
        className='gap-3'
      >
        {methods.map((method) => {
          const isBalance = method.type === 'balance'
          const isDisabled = isBalance && !quote.balance_enough
          return (
            <Label
              key={method.type}
              className={cn(
                'flex min-h-9 items-center gap-3 text-sm font-normal',
                isDisabled && 'text-muted-foreground'
              )}
            >
              <RadioGroupItem value={method.type} disabled={isDisabled} />
              {!isBalance &&
                getPaymentIcon(method.type.replace(/^epay:/, ''), 'size-4')}
              <span className='min-w-0 break-words'>
                {isBalance ? t('Balance') : t(method.name)}
              </span>
              {isBalance && (
                <span className='text-muted-foreground ms-auto text-xs tabular-nums'>
                  {quote.balance_enough
                    ? balance
                    : t('{{amount}}, not enough', { amount: balance })}
                </span>
              )}
            </Label>
          )
        })}
      </RadioGroup>
      {!quote.balance_enough && (
        <p className='text-muted-foreground text-xs'>
          {props.value
            ? t('Pay online, or top up your balance first.')
            : t(
                'No online payment is available. Top up your balance first.'
              )}{' '}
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
    </fieldset>
  )
}
