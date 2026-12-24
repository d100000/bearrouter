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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticPagination } from '@/components/data-table/static/static-pagination'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  ResponsiveTable,
  type ResponsiveColumn,
} from '@/features/my-subscription/components/responsive-table'
import { useDisplayLocale } from '@/features/my-subscription/hooks/use-display-locale'
import { formatDateTime } from '@/features/my-subscription/lib/format'
import { ORDER_TYPE_KEYS } from '@/features/my-subscription/lib/labels'
import { formatQuotaAsMoney, localizedField } from '@/features/plans'
import { formatAffiliateRatio } from '@/features/wallet/lib/affiliate'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { commissionsQueryOptions, type SubscriptionCommission } from '../api'

const PAGE_SIZE = 20

/** Commissions on subscriptions, newest first. */
export function CommissionList() {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const [page, setPage] = useState(1)
  const query = useQuery({
    ...commissionsQueryOptions(page, PAGE_SIZE),
    placeholderData: (previous) => previous,
  })

  if (query.isPending) return <Skeleton className='h-40 w-full' />
  if (query.isError && !query.data) {
    return (
      <ErrorState
        className='min-h-40'
        title={t('Commissions could not be loaded')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const items = query.data?.items ?? []
  if (items.length === 0) {
    return (
      <EmptyState
        className='min-h-40'
        title={t('No commissions yet')}
        description={t(
          'When someone you invited pays for a subscription, your commission appears here.'
        )}
      />
    )
  }

  const getPlanTitle = (item: SubscriptionCommission) => {
    const plan = { title: item.plan_title, i18n: item.plan_i18n }
    return localizedField(plan, 'title', language) || '–'
  }
  const columns: ResponsiveColumn<SubscriptionCommission>[] = [
    {
      id: 'time',
      header: t('Time'),
      cell: (item) => formatDateTime(item.created_at, locale),
    },
    {
      id: 'invitee',
      header: t('Invited person'),
      cell: (item) => item.invitee_name,
    },
    { id: 'plan', header: t('Plan'), cell: getPlanTitle },
    {
      id: 'type',
      header: t('Type'),
      cell: (item) => t(ORDER_TYPE_KEYS[item.order_type]),
    },
    {
      id: 'amount',
      header: t('Paid amount'),
      numeric: true,
      cell: (item) => formatBillingCurrencyFromUSD(item.amount, { locale }),
    },
    {
      id: 'ratio',
      header: t('Rate'),
      numeric: true,
      cell: (item) => formatAffiliateRatio(item.ratio, language),
    },
    {
      id: 'commission',
      header: t('Commission'),
      numeric: true,
      cell: (item) => formatQuotaAsMoney(item.commission_quota, { locale }),
    },
  ]

  return (
    <div className='flex flex-col gap-6'>
      <ResponsiveTable
        columns={columns}
        data={items}
        getRowKey={(item) => item.id}
      />
      <StaticPagination
        total={query.data?.total ?? items.length}
        page={page}
        pageSize={PAGE_SIZE}
        onPage={setPage}
      />
    </div>
  )
}
