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

import { StaticDataTable } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { localizedField, PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import { AdminSection, useAdminFormat } from '@/features/subscriptions/admin-ui'

import { getOrderStatusLabels, getOrderTypeLabels } from '../lib/labels'
import type { SubscriberOrder } from '../types'

export function SubscriberOrders(props: { orders: SubscriberOrder[] }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const typeLabels = getOrderTypeLabels(t)
  const statusLabels = getOrderStatusLabels(t)

  return (
    <AdminSection title={t('Orders')}>
      <StaticDataTable
        data={props.orders}
        getRowKey={(order) => order.id}
        emptyContent={t('No orders yet')}
        columns={[
          {
            id: 'time',
            header: t('Time'),
            cellClassName: 'whitespace-nowrap',
            cell: (order) => format.dateTime(order.create_time),
          },
          {
            id: 'type',
            header: t('Type'),
            cell: (order) => typeLabels[order.order_type] ?? order.order_type,
          },
          {
            id: 'plan',
            header: t('Plan'),
            cell: (order) => {
              const plan = { title: order.plan_title, i18n: order.plan_i18n }
              const title = localizedField(plan, 'title', format.language)
              const period = order.period
                ? t(PLAN_PERIOD_LABEL_KEYS[order.period])
                : ''
              return [title, period].filter(Boolean).join(' · ') || '-'
            },
          },
          {
            id: 'amount',
            header: t('Amount'),
            className: 'text-end',
            cellClassName: 'text-end tabular-nums',
            cell: (order) => format.usd(order.money),
          },
          {
            id: 'method',
            header: t('Payment method'),
            cell: (order) => order.payment_method || '-',
          },
          {
            id: 'status',
            header: t('Status'),
            cell: (order) => {
              const badge = statusLabels[order.status]
              return badge ? (
                <StatusBadge {...badge} copyable={false} />
              ) : (
                order.status
              )
            },
          },
          {
            id: 'commission',
            header: t('Commission'),
            className: 'text-end',
            cellClassName: 'text-end tabular-nums',
            cell: (order) =>
              order.commission_quota > 0
                ? format.quota(order.commission_quota)
                : '-',
          },
        ]}
      />
    </AdminSection>
  )
}
