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
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import {
  AdminSection,
  FigureRow,
  useAdminFormat,
} from '@/features/subscriptions/admin-ui'
import { cn } from '@/lib/utils'

import type { CostReport, PlanMargin } from '../types'

/** Subscription margin per plan, and balance billing and VIP on their own. */
export function MarginSection(props: { margin: CostReport['margin'] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { margin } = props

  const amount = (
    id: 'revenue' | 'cost' | 'commission' | 'margin',
    header: string
  ): StaticDataTableColumn<PlanMargin> => ({
    id,
    header,
    className: 'text-end',
    cellClassName: (row) =>
      cn(
        'text-end tabular-nums',
        id === 'margin' && row.margin < 0 && 'text-destructive'
      ),
    cell: (row) => format.usd(row[id]),
  })

  return (
    <div className='space-y-14'>
      <AdminSection
        title={t('Subscription margin')}
        description={t(
          'Subscription revenue minus the upstream cost of subscription requests and commissions.'
        )}
      >
        <FigureRow
          size='small'
          items={[
            { label: t('Revenue'), value: format.usd(margin.revenue) },
            { label: t('Upstream cost'), value: format.usd(margin.cost) },
            { label: t('Commission'), value: format.usd(margin.commission) },
            {
              label: t('Margin'),
              value: format.usd(margin.margin),
              negative: margin.margin < 0,
            },
          ]}
        />
        <StaticDataTable
          data={margin.plans ?? []}
          getRowKey={(row) => `${row.plan_id}-${row.period}`}
          emptyContent={t('No Data')}
          columns={[
            { id: 'plan', header: t('Plan'), cell: (row) => row.title },
            {
              id: 'period',
              header: t('Billing period'),
              cell: (row) => t(PLAN_PERIOD_LABEL_KEYS[row.period]),
            },
            amount('revenue', t('Revenue')),
            amount('cost', t('Upstream cost')),
            amount('commission', t('Commission')),
            amount('margin', t('Margin')),
            {
              id: 'rate',
              header: t('Margin rate'),
              className: 'text-end',
              cellClassName: (row) =>
                cn(
                  'text-end tabular-nums',
                  row.margin_rate < 0 && 'text-destructive'
                ),
              cell: (row) => format.share(row.margin_rate),
            },
          ]}
        />
      </AdminSection>
      <AdminSection
        title={t('Balance billing and VIP')}
        description={t('Counted on their own, never mixed with subscriptions.')}
      >
        <div className='grid gap-10 lg:grid-cols-2'>
          <div className='space-y-4'>
            <h4 className='text-muted-foreground text-sm'>
              {t('Balance billing')}
            </h4>
            <FigureRow
              size='small'
              items={[
                {
                  label: t('Revenue'),
                  value: format.usd(margin.wallet.revenue),
                },
                {
                  label: t('Upstream cost'),
                  value: format.usd(margin.wallet.cost),
                },
                {
                  label: t('Margin'),
                  value: format.usd(margin.wallet.margin),
                  negative: margin.wallet.margin < 0,
                },
              ]}
            />
          </div>
          <div className='space-y-4'>
            <h4 className='text-muted-foreground text-sm'>{t('VIP')}</h4>
            <FigureRow
              size='small'
              items={[
                {
                  label: t('Usage revenue'),
                  value: format.usd(margin.vip.revenue),
                },
                {
                  label: t('Membership fees'),
                  value: format.usd(margin.vip.fee),
                },
                {
                  label: t('Upstream cost'),
                  value: format.usd(margin.vip.cost),
                },
                {
                  label: t('Margin'),
                  value: format.usd(margin.vip.margin),
                  negative: margin.vip.margin < 0,
                },
              ]}
            />
          </div>
        </div>
      </AdminSection>
    </div>
  )
}
