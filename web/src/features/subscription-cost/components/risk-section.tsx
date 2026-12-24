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
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticDataTable } from '@/components/data-table'
import { AdminSection, useAdminFormat } from '@/features/subscriptions/admin-ui'

import type { CostReport } from '../types'

function UserLink(props: { userId: number; children: ReactNode }) {
  return (
    <Link
      to='/subscribers/$userId'
      params={{ userId: String(props.userId) }}
      className='hover:text-primary underline underline-offset-4'
    >
      {props.children}
    </Link>
  )
}

/** Users and plans at a loss, one channel carrying too much, busy limits. */
export function RiskSection(props: { risk: CostReport['risk'] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { risk } = props
  return (
    <AdminSection title={t('Risks')}>
      <div className='space-y-10'>
        {risk.top_channel?.name ? (
          <p className='text-sm'>
            {t('{{channel}} carries {{share}} of the cost.', {
              channel: risk.top_channel.name,
              share: format.share(risk.top_channel.share),
            })}
          </p>
        ) : null}
        <div className='space-y-3'>
          <h4 className='text-muted-foreground text-sm'>
            {t('Users who cost more than they paid')}
          </h4>
          <StaticDataTable
            data={risk.loss_users ?? []}
            getRowKey={(row) => row.user_id}
            emptyContent={t('Nothing to report')}
            columns={[
              {
                id: 'user',
                header: t('User'),
                cell: (row) => (
                  <UserLink userId={row.user_id}>{row.username}</UserLink>
                ),
              },
              { id: 'plan', header: t('Plan'), cell: (row) => row.plan_title },
              {
                id: 'paid',
                header: t('Amount paid'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (row) => format.usd(row.paid),
              },
              {
                id: 'cost',
                header: t('Upstream cost'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (row) => format.usd(row.cost),
              },
              {
                id: 'loss',
                header: t('Loss'),
                className: 'text-end',
                cellClassName: 'text-destructive text-end tabular-nums',
                cell: (row) => format.usd(row.loss),
              },
            ]}
          />
        </div>
        <div className='grid gap-10 lg:grid-cols-2'>
          <div className='min-w-0 space-y-3'>
            <h4 className='text-muted-foreground text-sm'>
              {t('Plans with a negative margin')}
            </h4>
            <StaticDataTable
              data={risk.loss_plans ?? []}
              getRowKey={(row) => row.plan_id}
              emptyContent={t('Nothing to report')}
              columns={[
                { id: 'plan', header: t('Plan'), cell: (row) => row.title },
                {
                  id: 'margin',
                  header: t('Margin'),
                  className: 'text-end',
                  cellClassName: 'text-destructive text-end tabular-nums',
                  cell: (row) => format.usd(row.margin),
                },
              ]}
            />
          </div>
          <div className='min-w-0 space-y-3'>
            <h4 className='text-muted-foreground text-sm'>
              {t('Users who often hit the concurrency or RPM limit')}
            </h4>
            <StaticDataTable
              data={risk.rate_limited_users ?? []}
              getRowKey={(row) => row.user_id}
              emptyContent={t('Nothing to report')}
              columns={[
                {
                  id: 'user',
                  header: t('User'),
                  cell: (row) => (
                    <UserLink userId={row.user_id}>{row.username}</UserLink>
                  ),
                },
                {
                  id: 'count',
                  header: t('Rate limited (429)'),
                  className: 'text-end',
                  cellClassName: 'text-end tabular-nums',
                  cell: (row) => format.number(row.count),
                },
              ]}
            />
          </div>
        </div>
      </div>
    </AdminSection>
  )
}
