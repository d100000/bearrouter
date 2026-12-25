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
import { skipToken, useMutation, useQuery } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { handleServerError } from '@/lib/handle-server-error'

import { createOrder, getQuote, MY_SUBSCRIPTION_KEY } from '../api'
import { openPayment } from '../lib/open-payment'
import { getDefaultPaymentMethod } from '../lib/quote'
import type { CheckoutTarget, CreateOrderResult } from '../types'

/** The price of a purchase, how it is paid, and the step that pays it. */
export function usePurchase(options: {
  /** Left out while nothing can be bought, for example before signing in. */
  target: CheckoutTarget | undefined
  /** Told before the buyer is sent to the payment page. */
  onOrder: (result: CreateOrderResult) => void | Promise<void>
}) {
  const { t } = useTranslation()
  const { target } = options
  const termsRef = useRef<HTMLElement>(null)
  const [chosenMethod, setMethod] = useState<string>()
  const [accepted, setAccepted] = useState(false)
  const [isReminded, setIsReminded] = useState(false)

  const quoteQuery = useQuery({
    queryKey: [...MY_SUBSCRIPTION_KEY, 'quote', target],
    queryFn: target ? () => getQuote(target) : skipToken,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    meta: { errorToast: false },
  })
  const quote = quoteQuery.data

  const order = useMutation({
    mutationFn: createOrder,
    onSuccess: async (result) => {
      await options.onOrder(result)
      openPayment(result)
    },
    onError: (error) => {
      handleServerError(error, t('The order could not be created'))
      // The price may have moved since the quote: show the one that applies.
      void quoteQuery.refetch()
    },
  })

  const isUsable = quote?.methods?.some(
    (method) =>
      method.type === chosenMethod &&
      (method.type !== 'balance' || quote.balance_enough)
  )
  let method = quote ? getDefaultPaymentMethod(quote) : undefined
  if (isUsable) method = chosenMethod

  const pay = () => {
    if (!accepted) {
      setIsReminded(true)
      termsRef.current?.focus()
      return
    }
    if (!target || !quote || !method) return
    order.mutate({
      ...target,
      period: quote.period,
      payment_method: method,
      expected_amount: quote.amount,
      accept_terms: true,
    })
  }

  return {
    quoteQuery,
    quote,
    method,
    setMethod,
    accepted,
    accept: (value: boolean) => {
      setAccepted(value)
      if (value) setIsReminded(false)
    },
    /** The buyer pressed the button without accepting the terms. */
    isReminded,
    termsRef,
    pay,
    isPaying: order.isPending,
    canPay:
      Boolean(quote && method) && !order.isPending && !quoteQuery.isFetching,
  }
}

export type Purchase = ReturnType<typeof usePurchase>
