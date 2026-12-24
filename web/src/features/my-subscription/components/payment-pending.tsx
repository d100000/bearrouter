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
import { useQuery } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

import { subscriptionOrdersQueryOptions } from '../api'
import { ORDER_STATUS } from '../lib/labels'
import { openPayment } from '../lib/open-payment'
import type { CreateOrderResult, SubscriptionOrder } from '../types'

const POLL_INTERVAL_MS = 4000
/** Orders created after this one, for example in another tab, come first. */
const RECENT_ORDERS = 20

/** Waits for the payment that was opened in another tab. */
export function PaymentPending(props: {
  order: CreateOrderResult
  onPaid: () => void
  /** The order ended without the purchase, perhaps with a credit. */
  onClosed: () => void
  onBack: () => void
}) {
  const { t } = useTranslation()
  const findOrder = (orders?: SubscriptionOrder[] | null) =>
    orders?.find((order) => order.trade_no === props.order.trade_no)
  const query = useQuery({
    ...subscriptionOrdersQueryOptions(1, RECENT_ORDERS),
    staleTime: 0,
    refetchInterval: (state) => {
      const status = findOrder(state.state.data?.items)?.status
      return !status || status === 'pending' ? POLL_INTERVAL_MS : false
    },
    meta: { errorToast: false },
  })
  const status = findOrder(query.data?.items)?.status

  const isClosed =
    status === 'expired' || status === 'failed' || status === 'credited'

  const onPaid = useEffectEvent(props.onPaid)
  const onClosed = useEffectEvent(props.onClosed)
  useEffect(() => {
    if (status === 'success') onPaid()
    if (isClosed) onClosed()
  }, [status, isClosed])

  return (
    <div className='flex flex-col gap-6'>
      <div className='space-y-3' role='status'>
        <p className='type-heading-2xs'>
          {isClosed
            ? t(ORDER_STATUS[status].labelKey)
            : t('Waiting for your payment')}
        </p>
        <p className='text-muted-foreground text-sm'>
          {status === 'credited' &&
            t(
              'Your payment arrived, but the purchase was no longer possible. The amount is now in your balance.'
            )}
          {(status === 'expired' || status === 'failed') &&
            t('The payment was not completed. You have not been charged.')}
          {!isClosed &&
            t(
              'Complete the payment on the page that just opened. This window updates by itself.'
            )}
        </p>
      </div>
      <div className='flex flex-wrap justify-end gap-3'>
        <Button variant='ghost' onClick={props.onBack}>
          {t('Back')}
        </Button>
        {!isClosed && (
          <Button variant='outline' onClick={() => openPayment(props.order)}>
            {t('Open the payment page again')}
          </Button>
        )}
      </div>
    </div>
  )
}
