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
import type { TFunction } from 'i18next'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticPagination } from '@/components/data-table/static/static-pagination'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { StatusBadge } from '@/components/status-badge'
import { Skeleton } from '@/components/ui/skeleton'
import { localizedField, type LocalizedContent } from '@/features/plans'
import { getPaymentMethodName } from '@/features/wallet/lib/billing'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { subscriptionOrdersQueryOptions } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDateTime } from '../lib/format'
import { ORDER_STATUS, ORDER_TYPE_KEYS, PERIOD_NAME_KEYS } from '../lib/labels'
import type { SubscriptionOrder } from '../types'
import { ResponsiveTable, type ResponsiveColumn } from './responsive-table'

const PAGE_SIZE = 20

function getMethodName(method: string, t: TFunction): string {
  if (!method) return '–'
  if (method === 'balance') return t('Balance')
  return getPaymentMethodName(method.replace(/^epay:/, ''), t)
}

function getOrderPlan(order: SubscriptionOrder): {
  title: string
  i18n?: LocalizedContent | null
} {
  return { title: order.plan_title, i18n: order.plan_i18n }
}

/** Every purchase, grant and redeemed code, with what became of it. */
export function OrderHistory() {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const [page, setPage] = useState(1)
  const query = useQuery({
    ...subscriptionOrdersQueryOptions(page, PAGE_SIZE),
    placeholderData: (previous) => previous,
  })

  if (query.isPending) return <Skeleton className='h-60 w-full' />
  if (query.isError && !query.data) {
    return (
      <ErrorState
        title={t('Orders could not be loaded')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const orders = query.data?.items ?? []
  if (orders.length === 0) {
    return (
      <EmptyState
        title={t('No orders yet')}
        description={t('Your purchases, renewals and upgrades appear here.')}
      />
    )
  }

  const columns: ResponsiveColumn<SubscriptionOrder>[] = [
    {
      id: 'time',
      header: t('Time'),
      cell: (order) => formatDateTime(order.create_time, locale),
    },
    {
      id: 'type',
      header: t('Type'),
      cell: (order) => t(ORDER_TYPE_KEYS[order.order_type]),
    },
    {
      id: 'plan',
      header: t('Plan'),
      cell: (order) =>
        localizedField(getOrderPlan(order), 'title', language) || '–',
    },
    {
      id: 'period',
      header: t('Billing period'),
      cell: (order) => (order.period ? t(PERIOD_NAME_KEYS[order.period]) : '–'),
    },
    {
      id: 'method',
      header: t('Payment Method'),
      cell: (order) => getMethodName(order.payment_method, t),
    },
    {
      id: 'money',
      header: t('Amount'),
      numeric: true,
      cell: (order) => formatBillingCurrencyFromUSD(order.money, { locale }),
    },
    {
      id: 'status',
      header: t('Status'),
      cell: (order) => (
        <StatusBadge
          label={t(ORDER_STATUS[order.status].labelKey)}
          variant={ORDER_STATUS[order.status].variant}
          copyable={false}
        />
      ),
    },
  ]

  return (
    <div className='flex flex-col gap-6'>
      <ResponsiveTable
        columns={columns}
        data={orders}
        getRowKey={(order) => order.id}
      />
      <StaticPagination
        total={query.data?.total ?? orders.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPage={setPage}
      />
    </div>
  )
}
