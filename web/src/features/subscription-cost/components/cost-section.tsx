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
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  AdminSection,
  FigureRow,
  OptionTabs,
  ShareBars,
  TrendChart,
  useAdminFormat,
  type TrendSeries,
} from '@/features/subscriptions/admin-ui'

import type { CostReport } from '../types'

type Split = 'by_plan' | 'by_model' | 'by_channel'

/** Upstream cost of the requests that subscriptions paid for. */
export function CostSection(props: { cost: CostReport['cost'] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const [split, setSplit] = useState<Split>('by_plan')
  const { cost } = props
  const rows = useMemo(
    () =>
      (cost.trend ?? []).map((day) => ({ ...day, label: format.day(day.day) })),
    [cost.trend, format]
  )
  const series = useMemo(
    (): TrendSeries<'revenue' | 'cost'>[] => [
      { key: 'revenue', name: t('Revenue'), color: 1 },
      { key: 'cost', name: t('Upstream cost'), color: 2 },
    ],
    [t]
  )

  return (
    <div className='space-y-14'>
      <AdminSection
        title={t('Upstream cost')}
        description={t(
          'What requests paid by a subscription cost upstream. Revenue is spread day by day over the period that was bought.'
        )}
      >
        <FigureRow
          size='small'
          items={[
            { label: t('Total cost'), value: format.usd(cost.total) },
            { label: t('Cost per user'), value: format.usd(cost.per_user) },
            {
              label: t('Requests with unknown cost'),
              value: format.number(cost.unknown_requests),
              hint:
                cost.unknown_requests > 0
                  ? t(
                      'Their channel has no cost price, so they are missing from the total.'
                    )
                  : undefined,
            },
          ]}
        />
        <TrendChart
          aria-label={t('Revenue and cost per day')}
          labelHeader={t('Date')}
          type='line'
          rows={rows}
          series={series}
          formatValue={format.usd}
        />
      </AdminSection>
      <AdminSection
        title={t('Where the cost comes from')}
        actions={
          <OptionTabs<Split>
            aria-label={t('Where the cost comes from')}
            value={split}
            onChange={setSplit}
            options={[
              { value: 'by_plan', label: t('Plan') },
              { value: 'by_model', label: t('Model') },
              { value: 'by_channel', label: t('Channel') },
            ]}
          />
        }
      >
        <ShareBars
          items={(cost[split] ?? []).map((part, index) => ({
            // Models have no numeric id, so the position keeps keys unique.
            id: `${part.id}-${part.name}-${index}`,
            name: part.name,
            value: format.usd(part.cost),
            share: part.share,
            shareLabel: format.share(part.share),
          }))}
        />
      </AdminSection>
    </div>
  )
}
