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
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticDataTable } from '@/components/data-table'
import {
  AdminSection,
  OptionTabs,
  QueryContent,
  TrendChart,
  useAdminFormat,
  type TrendSeries,
} from '@/features/subscriptions/admin-ui'

import { getSubscriberDays, SUBSCRIBERS_QUERY_KEY } from '../api'
import { getDayRange } from '../lib/day-range'
import type { SubscriberDays, SubscriberDaysRange } from '../types'

/** Usage per day as a curve and as a table that leads to the usage log. */
export function SubscriberUsage(props: { userId: number; username: string }) {
  const { t } = useTranslation()
  const [range, setRange] = useState<SubscriberDaysRange>('30')
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: [...SUBSCRIBERS_QUERY_KEY, 'days', props.userId, range],
    queryFn: () => getSubscriberDays(props.userId, range),
    placeholderData: (previous) => previous,
  })

  return (
    <AdminSection
      title={t('Daily usage')}
      description={t(
        'Subscription quota with the balance usage on top. The dashed line is the month quota spread evenly over 30 days.'
      )}
      actions={
        <OptionTabs<SubscriberDaysRange>
          aria-label={t('Time range')}
          value={range}
          onChange={setRange}
          options={[
            { value: '7', label: t('{{count}} days', { count: 7 }) },
            { value: '30', label: t('{{count}} days', { count: 30 }) },
            { value: 'period', label: t('Whole period') },
          ]}
        />
      }
    >
      <QueryContent query={query}>
        {(data) => <UsageDays data={data} username={props.username} />}
      </QueryContent>
    </AdminSection>
  )
}

type UsageSeriesKey = 'subscription_quota' | 'wallet_quota'

function UsageDays(props: { data: SubscriberDays | null; username: string }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const days = useMemo(() => props.data?.days ?? [], [props.data])
  const dailyReference = props.data?.daily_reference ?? 0
  const rows = useMemo(
    () => days.map((day) => ({ ...day, label: format.day(day.day) })),
    [days, format]
  )
  const series = useMemo(
    (): TrendSeries<UsageSeriesKey>[] => [
      { key: 'subscription_quota', name: t('Subscription quota'), color: 1 },
      { key: 'wallet_quota', name: t('Balance usage'), color: 2 },
    ],
    [t]
  )
  const reference = useMemo(
    () =>
      dailyReference > 0
        ? { value: dailyReference, label: t('Even daily share') }
        : undefined,
    [dailyReference, t]
  )

  return (
    <div className='space-y-6'>
      <TrendChart
        aria-label={t('Daily usage')}
        labelHeader={t('Date')}
        type='area'
        stacked
        rows={rows}
        series={series}
        formatValue={format.quota}
        reference={reference}
      />
      {days.length > 0 ? (
        <div className='max-h-96 overflow-auto'>
          <StaticDataTable
            data={[...days].reverse()}
            getRowKey={(day) => day.day}
            columns={[
              {
                id: 'day',
                header: t('Date'),
                cell: (day) => {
                  const dayRange = getDayRange(day.day)
                  return (
                    <Link
                      to='/usage-logs/$section'
                      params={{ section: 'common' }}
                      search={{ username: props.username, ...dayRange }}
                      className='hover:text-primary whitespace-nowrap underline underline-offset-4'
                    >
                      {day.day}
                    </Link>
                  )
                },
              },
              {
                id: 'requests',
                header: t('Requests'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (day) => format.number(day.requests),
              },
              {
                id: 'subscription',
                header: t('Subscription quota'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (day) => format.quota(day.subscription_quota),
              },
              {
                id: 'wallet',
                header: t('Balance usage'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (day) => format.quota(day.wallet_quota),
              },
              {
                id: 'cost',
                header: t('Upstream cost'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (day) => format.quota(day.cost_quota),
              },
            ]}
          />
        </div>
      ) : null}
    </div>
  )
}
