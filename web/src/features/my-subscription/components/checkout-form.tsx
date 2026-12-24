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
import { useMutation, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PLAN_PERIOD_LABEL_KEYS, type PlanPeriod } from '@/features/plans'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { handleServerError } from '@/lib/handle-server-error'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { createOrder, getQuote, MY_SUBSCRIPTION_KEY } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import { openPayment } from '../lib/open-payment'
import { getDefaultPaymentMethod } from '../lib/quote-lines'
import type { CheckoutTarget, CreateOrderResult } from '../types'
import { PaymentMethodPicker } from './payment-method-picker'
import { QuoteDetails } from './quote-details'

export function CheckoutForm(props: {
  target: CheckoutTarget
  subject: string
  periods?: readonly PlanPeriod[]
  onCancel: () => void
  onOrder: (result: CreateOrderResult) => void
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const [period, setPeriod] = useState(props.target.period)
  const [chosenMethod, setChosenMethod] = useState<string>()
  const [accepted, setAccepted] = useState(false)
  const target = { ...props.target, period }

  const quoteQuery = useQuery({
    queryKey: [...MY_SUBSCRIPTION_KEY, 'quote', target],
    queryFn: () => getQuote(target),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    meta: { errorToast: false },
  })
  const quote = quoteQuery.data

  const order = useMutation({
    mutationFn: createOrder,
    onSuccess: (result) => {
      openPayment(result)
      props.onOrder(result)
    },
    onError: (error) => {
      handleServerError(error, t('The order could not be created'))
      // The price may have moved since the quote: show the one that applies.
      void quoteQuery.refetch()
    },
  })

  const methods = quote?.methods ?? []
  const isUsable = (type: string | undefined) =>
    methods.some(
      (method) =>
        method.type === type &&
        (method.type !== 'balance' || quote?.balance_enough)
    )
  let method = quote ? getDefaultPaymentMethod(quote) : undefined
  if (isUsable(chosenMethod)) method = chosenMethod

  const pay = () => {
    if (!quote || !method || !accepted) return
    order.mutate({
      ...target,
      period: quote.period,
      payment_method: method,
      expected_amount: quote.amount,
      accept_terms: true,
    })
  }

  const periods = props.periods ?? []
  const isBusy = order.isPending || quoteQuery.isFetching

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-col gap-3'>
        <p className='type-heading-2xs break-words'>{props.subject}</p>
        {periods.length > 1 && (
          <Tabs
            value={period}
            onValueChange={(value) => setPeriod(value as PlanPeriod)}
          >
            <TabsList variant='line' aria-label={t('Billing period')}>
              {periods.map((item) => (
                <TabsTrigger key={item} value={item} disabled={order.isPending}>
                  {t(PLAN_PERIOD_LABEL_KEYS[item])}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        )}
        {periods.length <= 1 && (
          <p className='text-muted-foreground text-sm'>
            {t(PLAN_PERIOD_LABEL_KEYS[period])}
          </p>
        )}
      </div>

      {quoteQuery.isPending && <Skeleton className='h-40 w-full' />}
      {quoteQuery.isError && !quote && (
        <ErrorState
          className='min-h-40'
          title={t('This purchase is not available')}
          description={getServerErrorMessage(quoteQuery.error)}
          onRetry={() => void quoteQuery.refetch()}
        />
      )}
      {quote && (
        <>
          <QuoteDetails quote={quote} />
          <PaymentMethodPicker
            quote={quote}
            value={method}
            onChange={setChosenMethod}
            disabled={order.isPending}
          />
          <Label className='flex items-start gap-3 text-sm leading-relaxed font-normal'>
            <Checkbox
              className='mt-0.5'
              checked={accepted}
              disabled={order.isPending}
              onCheckedChange={(checked) => setAccepted(checked)}
            />
            <span>
              {t(
                'I understand that this purchase cannot be refunded and that plans cannot be downgraded.'
              )}
            </span>
          </Label>
        </>
      )}

      <div className='flex flex-wrap justify-end gap-3'>
        <Button
          variant='ghost'
          onClick={props.onCancel}
          disabled={order.isPending}
        >
          {t('Cancel')}
        </Button>
        <Button
          onClick={pay}
          disabled={!quote || !method || !accepted || isBusy}
        >
          {order.isPending || !quote
            ? t('Processing...')
            : t('Pay {{amount}}', {
                amount: formatBillingCurrencyFromUSD(quote.amount, { locale }),
              })}
        </Button>
      </div>
    </div>
  )
}
