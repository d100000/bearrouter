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
import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { cn } from '@/lib/utils'

import { useDisplayLocale } from '../hooks/use-display-locale'
import type { Purchase } from '../hooks/use-purchase'
import { getQuoteFormula } from '../lib/quote'

/** The sum behind the amount, the terms and the button that spends the money. */
export function PayPanel(props: {
  purchase: Purchase
  label: string
  /** What follows from paying, for example until when the plan runs. */
  note?: ReactNode
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const reminderId = useId()
  const { purchase } = props
  const { quote } = purchase
  const format = (amount: number) =>
    formatBillingCurrencyFromUSD(amount, { locale })
  const formula = quote && getQuoteFormula(quote, format, t)

  return (
    <div className='flex flex-col gap-4'>
      {quote && formula && (
        <div className='flex items-end justify-between gap-6 text-sm tabular-nums'>
          <p className='flex min-w-0 flex-col gap-0.5'>
            <span className='font-semibold'>{t('Due today')}</span>
            <span className='text-xs text-pretty'>{formula}</span>
          </p>
          <p className='type-heading-xs shrink-0'>{format(quote.amount)}</p>
        </div>
      )}
      <div
        className={cn(
          'flex flex-col gap-2 rounded-md',
          purchase.isReminded && 'outline-warning outline-2 outline-offset-6'
        )}
      >
        <Label className='flex items-start gap-3 text-sm leading-relaxed font-normal'>
          <Checkbox
            ref={purchase.termsRef}
            className='mt-1'
            checked={purchase.accepted}
            disabled={purchase.isPaying}
            aria-describedby={purchase.isReminded ? reminderId : undefined}
            onCheckedChange={(checked) => purchase.accept(checked)}
          />
          <span>
            {t(
              'I understand that this purchase cannot be refunded and that plans cannot be downgraded.'
            )}
          </span>
        </Label>
        {purchase.isReminded && (
          <p id={reminderId} role='alert' className='text-warning ps-7 text-sm'>
            {t('Tick this box first, then pay.')}
          </p>
        )}
      </div>
      <Button
        className='h-auto min-h-13 w-full py-2 whitespace-normal'
        disabled={!purchase.canPay}
        onClick={purchase.pay}
      >
        {purchase.isPaying ? t('Processing...') : props.label}
      </Button>
      {props.note && (
        <p className='text-center text-xs text-balance wrap-break-word break-keep'>
          {props.note}
        </p>
      )}
    </div>
  )
}
