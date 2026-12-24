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
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticDataTable } from '@/components/data-table'
import {
  AdminSection,
  FigureRow,
  TrendChart,
  useAdminFormat,
  type TrendSeries,
} from '@/features/subscriptions/admin-ui'
import { cn } from '@/lib/utils'

import type { AnalyticsReport, GrowthCounts } from '../types'

export function GrowthSection(props: { growth: AnalyticsReport['growth'] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { growth } = props
  const rows = useMemo(
    () =>
      (growth.trend ?? []).map((day) => ({
        ...day,
        label: format.day(day.day),
      })),
    [format, growth.trend]
  )
  const series = useMemo(
    (): TrendSeries<keyof GrowthCounts>[] => [
      { key: 'new', name: t('New purchases'), color: 1 },
      { key: 'renew', name: t('Renewals'), color: 3 },
      { key: 'upgrade', name: t('Upgrades'), color: 2 },
      { key: 'convert', name: t('Period changes'), color: 5 },
      { key: 'churn', name: t('Lost'), color: 4, below: true },
    ],
    [t]
  )

  return (
    <AdminSection
      title={t('Growth')}
      description={t(
        'Subscriptions per day. Lost ones, which ended without a renewal, are drawn below the line.'
      )}
    >
      <FigureRow
        size='small'
        items={series.map((item) => ({
          label: item.name,
          value: format.number(growth[item.key]),
        }))}
      />
      <TrendChart
        aria-label={t('Growth')}
        labelHeader={t('Date')}
        type='bar'
        stacked
        rows={rows}
        series={series}
        formatValue={format.number}
      />
      <StaticDataTable
        data={growth.plans ?? []}
        getRowKey={(row) => row.plan_id}
        emptyContent={t('No Data')}
        columns={[
          { id: 'plan', header: t('Plan'), cell: (row) => row.title },
          {
            id: 'net',
            header: t('Net growth'),
            className: 'text-end',
            cellClassName: (row) =>
              cn('text-end tabular-nums', row.net < 0 && 'text-destructive'),
            cell: (row) => `${row.net > 0 ? '+' : ''}${format.number(row.net)}`,
          },
        ]}
      />
    </AdminSection>
  )
}
