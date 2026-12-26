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

import { ErrorState } from '@/components/error-state'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  localizedField,
  PLAN_PERIOD_LABEL_KEYS,
  PLAN_PERIOD_MONTHS,
  PlanSegments,
  type PlanPeriod,
  type PublicPlan,
} from '@/features/plans'
import { PlanFaq } from '@/features/plans/components/plan-faq'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { getServerErrorMessage } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { usePurchase } from '../hooks/use-purchase'
import type { CheckoutSearch } from '../lib/checkout-target'
import { formatDate } from '../lib/format'
import { PAY_LABEL_KEYS } from '../lib/labels'
import type { Offer } from '../lib/offer'
import type { CheckoutTarget, CreateOrderResult } from '../types'
import { CheckoutContents } from './checkout-contents'
import { CheckoutFrame, CheckoutHeadline } from './checkout-frame'
import { AccountStep, CheckoutStep, PeriodPicker } from './checkout-steps'
import { PayPanel } from './pay-panel'
import { PaymentMethodPicker } from './payment-method-picker'

/** The page that sells a plan or VIP: account, period, payment. */
export function CheckoutPurchase(props: {
  offer: Offer
  target: CheckoutTarget
  /** Without an account there is a price to see, but nothing to pay yet. */
  isGuest: boolean
  /** The plans to choose from; empty when the plan is given. */
  plans: PublicPlan[]
  onSearchChange: (search: CheckoutSearch) => void
  onOrder: (result: CreateOrderResult) => Promise<void>
}) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const { offer, target } = props
  const purchase = usePurchase({
    target: props.isGuest ? undefined : target,
    onOrder: props.onOrder,
  })
  const { quote, quoteQuery } = purchase
  const format = (amount: number) =>
    formatBillingCurrencyFromUSD(amount, { locale })

  const option = offer.options.find((entry) => entry.period === target.period)
  // Moving to a longer period costs less than its price; wait for the sum.
  const listPrice =
    target.action === 'convert' ? undefined : (option?.price ?? undefined)
  const amount = quote?.amount ?? listPrice
  const months = PLAN_PERIOD_MONTHS[target.period]
  const monthly = offer.options.find((entry) => entry.period === 'month')
  const notes: string[] = []
  if (months > 1 && option?.price) {
    notes.push(
      t('About {{price}} per month', { price: format(option.price / months) })
    )
  }
  if (option && option.saving > 0) {
    notes.push(
      t('{{amount}} less than paying monthly', {
        amount: format(option.saving),
      })
    )
  }

  const choose = (planId: number | undefined, period: PlanPeriod) =>
    props.onSearchChange(
      target.action === 'vip'
        ? { action: 'vip', period }
        : { plan: planId, period }
    )

  return (
    <CheckoutFrame
      toneClassName={offer.toneClassName}
      action={
        target.action === 'new' ? (
          <Link
            to='/plans'
            search={{ plan: target.plan_id, period: target.period }}
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            {t('All plans')}
          </Link>
        ) : (
          <Link
            to='/subscription'
            className={buttonVariants({ variant: 'ghost', size: 'sm' })}
          >
            {t('Back')}
          </Link>
        )
      }
      lead={
        <>
          <CheckoutHeadline
            subject={`${offer.title} · ${t(PLAN_PERIOD_LABEL_KEYS[target.period])}`}
            amount={
              amount === undefined ? (
                <Skeleton className='inline-block h-[0.8em] w-40' />
              ) : (
                format(amount)
              )
            }
            note={notes.join(' · ')}
          />
          {props.plans.length > 1 && (
            <PlanSegments
              className='max-md:hidden'
              label={t('Plan')}
              value={String(target.plan_id)}
              options={props.plans.map((item) => ({
                value: String(item.plan.id),
                label: localizedField(item.plan, 'title', language),
              }))}
              onChange={(value) => choose(Number(value), target.period)}
            />
          )}
          <CheckoutContents offer={offer} period={target.period} />
        </>
      }
    >
      <div className='flex flex-col gap-9'>
        <AccountStep number={1} />
        <CheckoutStep number={2} title={t('How long')}>
          <PeriodPicker
            options={offer.options}
            value={target.period}
            disabled={purchase.isPaying}
            onChange={(period) => choose(target.plan_id, period)}
          />
          {target.action === 'new' && months > 1 && monthly?.price && (
            <p className='text-xs'>
              {t('Want to try it first?')}{' '}
              <Button
                variant='link'
                className='h-auto min-h-0 p-0 text-xs'
                disabled={purchase.isPaying}
                onClick={() => choose(target.plan_id, 'month')}
              >
                {t('Switch to one month for {{price}}', {
                  price: format(monthly.price),
                })}
              </Button>
            </p>
          )}
        </CheckoutStep>
        <CheckoutStep number={3} title={t('How to pay')}>
          {props.isGuest && (
            <p className='text-sm'>
              {t('You choose how to pay after signing in.')}
            </p>
          )}
          {!props.isGuest && quoteQuery.isPending && (
            <Skeleton className='h-60 w-full' />
          )}
          {quoteQuery.isError && !quote && (
            <ErrorState
              className='min-h-40'
              title={t('This purchase is not available')}
              description={getServerErrorMessage(quoteQuery.error)}
              onRetry={() => void quoteQuery.refetch()}
            />
          )}
          {quote && (
            <div className='flex flex-col gap-6'>
              <PaymentMethodPicker
                quote={quote}
                value={purchase.method}
                onChange={purchase.setMethod}
                disabled={purchase.isPaying}
              />
              <PayPanel
                purchase={purchase}
                label={t(PAY_LABEL_KEYS[quote.action], {
                  plan: offer.title,
                  amount: format(quote.amount),
                })}
                note={
                  <>
                    {quote.action === 'convert' &&
                      t(
                        'The new period starts from the beginning of your current period, not from today.'
                      )}{' '}
                    {t('Runs until {{date}} and does not renew by itself.', {
                      date: formatDate(quote.new_end, locale),
                    })}
                  </>
                }
              />
            </div>
          )}
        </CheckoutStep>
        <section
          aria-label={t('Questions before you buy')}
          className={cn('border-t', !quote && 'mt-3')}
        >
          <PlanFaq short />
        </section>
      </div>
    </CheckoutFrame>
  )
}
