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
import { lazy, Suspense } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/ui/skeleton'
import { formatQuotaAsMoney } from '@/features/plans'
import { formatNumber } from '@/lib/format'

import { usageDaysQueryOptions } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDay } from '../lib/format'
import type { UsageDay } from '../types'
import { ResponsiveTable, type ResponsiveColumn } from './responsive-table'

const UsageChart = lazy(() => import('./usage-chart'))

const CHART_DAYS = 30

/** The last 30 days as a chart and, when asked for, as a table. */
export function UsageByDay(props: { withTable?: boolean }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const query = useQuery(usageDaysQueryOptions(CHART_DAYS))

  if (query.isPending) return <Skeleton className='h-60 w-full' />
  if (query.isError) {
    return (
      <ErrorState
        className='min-h-60'
        title={t('Usage could not be loaded')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const activeDays = query.data.filter((day) => day.requests > 0)
  if (activeDays.length === 0) {
    return (
      <p className='text-muted-foreground py-6 text-sm'>
        {t('No usage in the last 30 days.')}
      </p>
    )
  }

  const columns: ResponsiveColumn<UsageDay>[] = [
    {
      id: 'day',
      header: t('Date'),
      cell: (row) => formatDay(row.day, locale),
    },
    {
      id: 'requests',
      header: t('Requests'),
      numeric: true,
      cell: (row) => formatNumber(row.requests, locale),
    },
    {
      id: 'subscription',
      header: t('Subscription quota'),
      numeric: true,
      cell: (row) => formatQuotaAsMoney(row.subscription_quota, { locale }),
    },
    {
      id: 'balance',
      header: t('Balance'),
      numeric: true,
      cell: (row) => formatQuotaAsMoney(row.wallet_quota, { locale }),
    },
  ]

  return (
    <div className='flex flex-col gap-6'>
      <Suspense fallback={<Skeleton className='h-60 w-full' />}>
        <UsageChart days={query.data} />
      </Suspense>
      {props.withTable && (
        <ResponsiveTable
          columns={columns}
          data={[...activeDays].reverse()}
          getRowKey={(row) => row.day}
        />
      )}
    </div>
  )
}
