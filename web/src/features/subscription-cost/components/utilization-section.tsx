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

import {
  AdminSection,
  FigureRow,
  TrendChart,
  useAdminFormat,
  type TrendSeries,
} from '@/features/subscriptions/admin-ui'

import type { CostReport } from '../types'

/** How much of their quota subscribers use, and how many run into a limit. */
export function UtilizationSection(props: {
  utilization: CostReport['utilization']
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { utilization } = props
  const series = useMemo(
    (): TrendSeries<'users'>[] => [
      { key: 'users', name: t('Subscribers'), color: 1 },
    ],
    [t]
  )
  return (
    <AdminSection
      title={t('Quota utilization')}
      description={t('Subscribers by the share of their quota they have used.')}
    >
      <TrendChart
        aria-label={t('Quota utilization')}
        labelHeader={t('Quota used')}
        type='bar'
        rows={utilization.buckets ?? []}
        series={series}
        formatValue={format.number}
      />
      <FigureRow
        size='small'
        items={[
          {
            label: t('Filled the 5-hour window'),
            value: format.share(utilization.hit_5h),
            hint: t('of subscribers'),
          },
          {
            label: t('Filled the week window'),
            value: format.share(utilization.hit_week),
            hint: t('of subscribers'),
          },
          {
            label: t('Filled the month window'),
            value: format.share(utilization.hit_month),
            hint: t('of subscribers'),
          },
        ]}
      />
    </AdminSection>
  )
}
