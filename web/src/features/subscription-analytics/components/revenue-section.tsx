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

import { PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import {
  AdminSection,
  FigureRow,
  ShareBars,
  TrendChart,
  useAdminFormat,
  type TrendSeries,
} from '@/features/subscriptions/admin-ui'

import type { AnalyticsReport } from '../types'

export function RevenueSection(props: { revenue: AnalyticsReport['revenue'] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { revenue } = props
  const rows = useMemo(
    () =>
      (revenue.trend ?? []).map((day) => ({
        ...day,
        label: format.day(day.day),
      })),
    [format, revenue.trend]
  )
  const series = useMemo(
    (): TrendSeries<'revenue' | 'margin'>[] => [
      { key: 'revenue', name: t('Revenue'), color: 1 },
      { key: 'margin', name: t('Margin'), color: 3 },
    ],
    [t]
  )

  return (
    <div className='space-y-14'>
      <AdminSection title={t('Revenue')}>
        <FigureRow
          size='small'
          items={[
            { label: t('Revenue'), value: format.usd(revenue.total) },
            {
              label: t('Margin'),
              value: format.usd(revenue.margin),
              negative: revenue.margin < 0,
            },
            {
              label: t('Revenue per user'),
              value: format.usd(revenue.per_user),
            },
          ]}
        />
        <TrendChart
          aria-label={t('Revenue and margin per day')}
          labelHeader={t('Date')}
          type='line'
          rows={rows}
          series={series}
          formatValue={format.usd}
        />
      </AdminSection>
      <AdminSection title={t('Revenue by billing period')}>
        <ShareBars
          aria-label={t('Revenue by billing period')}
          items={(revenue.periods ?? []).map((item) => ({
            id: item.period,
            name: t(PLAN_PERIOD_LABEL_KEYS[item.period]),
            value: format.usd(item.revenue),
            share: item.share,
            shareLabel: format.share(item.share),
          }))}
        />
      </AdminSection>
    </div>
  )
}
