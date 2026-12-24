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
import { useTranslation } from 'react-i18next'

import { StaticDataTable } from '@/components/data-table'
import {
  AdminSection,
  FigureRow,
  useAdminFormat,
} from '@/features/subscriptions/admin-ui'

import type { AnalyticsReport } from '../types'

export function ExpirySection(props: { expiry: AnalyticsReport['expiry'] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { expiry } = props
  return (
    <AdminSection title={t('Ending soon')}>
      <FigureRow
        size='small'
        items={[
          {
            label: t('Ending within 7 days'),
            value: format.number(expiry.in_7_days),
          },
          {
            label: t('Ending within 30 days'),
            value: format.number(expiry.in_30_days),
          },
          {
            label: t('Renewal rate'),
            value: format.share(expiry.renewal_rate),
          },
        ]}
      />
      <StaticDataTable
        data={expiry.users ?? []}
        getRowKey={(row) => `${row.user_id}-${row.end_time}`}
        emptyContent={t('No subscription ends within 30 days')}
        columns={[
          {
            id: 'user',
            header: t('User'),
            cell: (row) => (
              <Link
                to='/subscribers/$userId'
                params={{ userId: String(row.user_id) }}
                className='hover:text-primary underline underline-offset-4'
              >
                {row.username}
              </Link>
            ),
          },
          { id: 'plan', header: t('Plan'), cell: (row) => row.plan_title },
          {
            id: 'end',
            header: t('Expires at'),
            cell: (row) => format.date(row.end_time),
          },
          {
            id: 'left',
            header: t('Days left'),
            className: 'text-end',
            cellClassName: 'text-end tabular-nums',
            cell: (row) => format.number(row.days_left),
          },
        ]}
      />
    </AdminSection>
  )
}
