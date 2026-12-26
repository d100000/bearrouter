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
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { ORDER_STATUS } from '../lib/labels'
import { openPayment } from '../lib/open-payment'
import type { CreateOrderResult, SubscriptionOrder } from '../types'

/** An order that is not paid yet, or whose payment came to nothing. */
export function OrderProgress(props: {
  /** Left out until the server has listed the order. */
  order: SubscriptionOrder | undefined
  /** Known in the tab that placed the order: opens its payment page again. */
  placed?: CreateOrderResult
  onChooseAgain?: () => void
}) {
  const { t } = useTranslation()
  const { order, placed } = props
  const status = order?.status ?? 'pending'
  const isPending = status === 'pending'
  const canReopen = placed?.status === 'pending'
  const steps = [
    { label: t('Order placed'), state: 'done' },
    { label: t('Waiting for your payment'), state: 'current' },
    { label: t('Your purchase starts at once'), state: 'next' },
  ]

  return (
    <div className='flex flex-col gap-6'>
      {isPending ? (
        <ol className='flex flex-col gap-3' role='status'>
          {steps.map((step) => (
            <li
              key={step.label}
              aria-current={step.state === 'current' ? 'step' : undefined}
              className={cn(
                'flex items-center gap-3',
                step.state === 'current' ? 'type-heading-2xs' : 'text-sm'
              )}
            >
              <span
                aria-hidden='true'
                className={cn(
                  'flex size-5 shrink-0 items-center justify-center rounded-full border',
                  step.state === 'current' &&
                    'border-primary motion-safe:animate-pulse border-2',
                  step.state === 'done' &&
                    'bg-primary text-primary-foreground border-primary'
                )}
              >
                {step.state === 'done' && <Check className='size-3.5' />}
              </span>
              <span>{step.label}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className='type-heading-2xs' role='status'>
          {t(ORDER_STATUS[status].labelKey)}
        </p>
      )}
      <p className='text-sm text-pretty'>
        {isPending &&
          (canReopen
            ? t(
                'Pay on the payment page. If it did not open, use the button below. This page updates by itself.'
              )
            : t('This page updates by itself once your payment arrives.'))}
        {status === 'credited' &&
          t(
            'Your payment arrived, but the purchase was no longer possible. The amount is now in your balance.'
          )}
        {(status === 'expired' || status === 'failed') &&
          t('The payment was not completed. You have not been charged.')}
      </p>
      <div className='flex flex-col gap-3'>
        {isPending && canReopen && (
          <Button onClick={() => openPayment(placed)}>
            {t('Open the payment page again')}
          </Button>
        )}
        {status === 'credited' && (
          <Button nativeButton={false} render={<Link to='/wallet' />}>
            {t('View your balance')}
          </Button>
        )}
        {props.onChooseAgain && (
          <Button variant='outline' onClick={props.onChooseAgain}>
            {isPending ? t('Pay another way') : t('Order again')}
          </Button>
        )}
      </div>
      {isPending && (
        <p className='text-xs text-pretty'>
          {t(
            'You can close this page. If the money arrives later, the purchase still starts, or the amount goes to your balance.'
          )}
        </p>
      )}
      {order && (
        <p className='text-xs break-all'>
          {t('Order number: {{number}}', { number: order.trade_no })}
        </p>
      )}
    </div>
  )
}
