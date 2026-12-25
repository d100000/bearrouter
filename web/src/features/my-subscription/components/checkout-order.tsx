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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  getPlanToneClass,
  localizedField,
  PLAN_PERIOD_LABEL_KEYS,
  type PublicPlan,
} from '@/features/plans'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { subscriptionOverviewQueryOptions, vipQueryOptions } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import { LATEST_ORDER, useOrder } from '../hooks/use-order'
import type { CheckoutSearch } from '../lib/checkout-target'
import { formatDate } from '../lib/format'
import {
  getOrderMethodName,
  getOrderPlanTitle,
  ORDER_TYPE_KEYS,
} from '../lib/labels'
import type { CreateOrderResult, SubscriptionOrder } from '../types'
import { CheckoutFrame, CheckoutHeadline } from './checkout-frame'
import { ConnectCard } from './connect-card'
import { OrderProgress } from './order-progress'

/** What the order was for, to place it again. */
function getSearchOfOrder(order: SubscriptionOrder): CheckoutSearch {
  const period = order.period || undefined
  return order.order_type === 'vip'
    ? { action: 'vip', period }
    : { plan: order.plan_id, period }
}

/** The page after ordering: it follows the payment and hands over the plan. */
export function CheckoutOrder(props: {
  tradeNo: string
  placed?: CreateOrderResult
  plans: PublicPlan[]
  onSearchChange: (search: CheckoutSearch) => void
}) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const { query, order } = useOrder(props.tradeNo)
  const isVip = order?.order_type === 'vip'
  const vipQuery = useQuery({ ...vipQueryOptions, enabled: isVip })

  const index = props.plans.findIndex((item) => item.plan.id === order?.plan_id)
  const toneClassName = isVip
    ? getPlanToneClass(2, 3)
    : getPlanToneClass(Math.max(0, index), props.plans.length)
  let title = ''
  if (isVip) title = localizedField(vipQuery.data, 'name', language) || t('VIP')
  else if (order) title = getOrderPlanTitle(order, language)

  if (query.isError && !query.data) {
    return (
      <CheckoutFrame toneClassName={toneClassName} lead={null}>
        <ErrorState
          title={t('Orders could not be loaded')}
          onRetry={() => void query.refetch()}
        />
      </CheckoutFrame>
    )
  }
  if (query.isSuccess && !order && props.tradeNo === LATEST_ORDER) {
    return (
      <CheckoutFrame toneClassName={toneClassName} lead={null}>
        <EmptyState
          title={t('No orders yet')}
          action={
            <Button nativeButton={false} render={<Link to='/plans' />}>
              {t('Choose a plan')}
            </Button>
          }
        />
      </CheckoutFrame>
    )
  }

  return (
    <CheckoutFrame
      toneClassName={toneClassName}
      lead={
        order ? (
          <CheckoutHeadline
            subject={[
              title,
              order.period && t(PLAN_PERIOD_LABEL_KEYS[order.period]),
            ]
              .filter(Boolean)
              .join(' · ')}
            amount={formatBillingCurrencyFromUSD(order.money, { locale })}
            note={[
              t(ORDER_TYPE_KEYS[order.order_type]),
              getOrderMethodName(order.payment_method, t),
            ].join(' · ')}
          />
        ) : (
          <Skeleton className='h-24 w-60' />
        )
      }
    >
      {order?.status === 'success' ? (
        <OrderDone
          order={order}
          title={title}
          item={props.plans[index]}
          toneClassName={toneClassName}
        />
      ) : (
        <OrderProgress
          order={order}
          placed={props.placed}
          onChooseAgain={
            order && (() => props.onSearchChange(getSearchOfOrder(order)))
          }
        />
      )}
    </CheckoutFrame>
  )
}

function OrderDone(props: {
  order: SubscriptionOrder
  title: string
  item: PublicPlan | undefined
  toneClassName: string
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const overviewQuery = useQuery(subscriptionOverviewQueryOptions)
  const { order } = props
  const isVip = order.order_type === 'vip'
  const end = isVip
    ? overviewQuery.data?.vip.end_time
    : overviewQuery.data?.subscription?.end_time

  return (
    <div className='flex flex-col gap-6'>
      <div className='flex flex-col gap-3' role='status'>
        <p className='type-heading-xs break-words'>
          {t('{{plan}} is active', { plan: props.title })}
        </p>
        {Boolean(end) && (
          <p className='text-sm'>
            {t('Runs until {{date}} and does not renew by itself.', {
              date: formatDate(end ?? 0, locale),
            })}
          </p>
        )}
      </div>
      {order.order_type === 'new' && props.item && order.period && (
        <>
          <ConnectCard
            item={props.item}
            period={order.period}
            toneClassName={props.toneClassName}
          />
          <p className='text-sm text-pretty'>
            {t(
              'Enter the address and the key in your client and you are ready to go.'
            )}
          </p>
        </>
      )}
      <div className='flex flex-wrap gap-3'>
        <Button
          className='flex-1'
          nativeButton={false}
          render={<Link to='/dashboard' />}
        >
          {t('Go to the console')}
        </Button>
        <Button
          className='flex-1'
          variant='outline'
          nativeButton={false}
          render={<Link to='/subscription' />}
        >
          {t('My plan')}
        </Button>
      </div>
      <p className='text-xs break-all'>
        {t('Order number: {{number}}', { number: order.trade_no })}
      </p>
    </div>
  )
}
