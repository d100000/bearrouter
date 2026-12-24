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
import type { ColumnDef } from '@tanstack/react-table'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { DataTableColumnHeader } from '@/components/data-table'
import { PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import { useAdminFormat } from '@/features/subscriptions/admin-ui'
import { formatTimestampRelative } from '@/lib/format'
import { cn } from '@/lib/utils'

import type { Subscriber } from '../types'
import { SubscriberStatusBadge, SubscriberTags } from './subscriber-badges'
import { WindowUsage } from './window-usage'

/** Column ids double as the server's sort keys and filter names. */
export function useSubscribersColumns(
  onOpen: (subscriber: Subscriber) => void
): ColumnDef<Subscriber>[] {
  const { t } = useTranslation()
  const format = useAdminFormat()

  return useMemo(
    (): ColumnDef<Subscriber>[] => [
      {
        accessorKey: 'username',
        id: 'tag',
        header: t('User'),
        enableSorting: false,
        enableHiding: false,
        meta: { mobileTitle: true },
        cell: ({ row }) => (
          <div className='min-w-0 space-y-1'>
            <button
              type='button'
              className='hover:text-primary focus-visible:ring-ring block max-w-full truncate rounded-sm text-start outline-none focus-visible:ring-2'
              onClick={() => onOpen(row.original)}
            >
              {row.original.username}
            </button>
            {row.original.email ? (
              <div className='text-muted-foreground truncate text-xs'>
                {row.original.email}
              </div>
            ) : null}
            <SubscriberTags tags={row.original.tags} />
          </div>
        ),
        size: 230,
      },
      {
        accessorKey: 'plan_title',
        id: 'plan',
        header: t('Plan'),
        enableSorting: false,
        cell: ({ row }) => {
          const { period, vip } = row.original
          return (
            <div className='min-w-0'>
              <div className='truncate'>{row.original.plan_title || '-'}</div>
              <div className='text-muted-foreground flex gap-2 text-xs'>
                {period ? t(PLAN_PERIOD_LABEL_KEYS[period]) : null}
                {vip ? <span className='text-foreground'>VIP</span> : null}
              </div>
            </div>
          )
        },
        size: 140,
      },
      {
        accessorKey: 'status',
        header: t('Status'),
        enableSorting: false,
        meta: { mobileBadge: true },
        cell: ({ row }) => (
          <SubscriberStatusBadge status={row.original.status} />
        ),
        size: 150,
      },
      {
        accessorKey: 'end_time',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('Expires at')} />
        ),
        cell: ({ row }) => (
          <div>
            <div className='whitespace-nowrap'>
              {format.date(row.original.end_time)}
            </div>
            {row.original.days_left > 0 ? (
              <div className='text-muted-foreground text-xs'>
                {t('{{count}} days left', { count: row.original.days_left })}
              </div>
            ) : null}
          </div>
        ),
        size: 140,
      },
      {
        id: 'usage',
        accessorFn: (row) => row.windows?.length ?? 0,
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('Usage')} />
        ),
        cell: ({ row }) => <WindowUsage windows={row.original.windows} />,
        size: 170,
      },
      {
        id: 'consumption',
        header: t('Used this cycle'),
        enableSorting: false,
        meta: { mobileHidden: true },
        cell: ({ row }) => (
          <div className='text-xs tabular-nums'>
            <div>
              {t('Subscription')}{' '}
              {format.quota(row.original.subscription_quota)}
            </div>
            <div className='text-muted-foreground'>
              {t('Balance')} {format.quota(row.original.wallet_quota)}
            </div>
          </div>
        ),
        size: 170,
      },
      {
        id: 'cost',
        accessorKey: 'cost_quota',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('Upstream cost')} />
        ),
        meta: { mobileHidden: true },
        cell: ({ row }) => (
          <span className='tabular-nums'>
            {format.quota(row.original.cost_quota)}
          </span>
        ),
        size: 130,
      },
      {
        accessorKey: 'margin',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('Margin')} />
        ),
        cell: ({ row }) => (
          <div className='tabular-nums'>
            <div className={cn(row.original.margin < 0 && 'text-destructive')}>
              {format.usd(row.original.margin)}
            </div>
            <div className='text-muted-foreground text-xs'>
              {t('Paid {{amount}}', {
                amount: format.usd(row.original.paid),
              })}
            </div>
          </div>
        ),
        size: 140,
      },
      {
        id: 'last_request',
        accessorKey: 'last_request_at',
        header: ({ column }) => (
          <DataTableColumnHeader column={column} title={t('Last request')} />
        ),
        meta: { mobileHidden: true },
        cell: ({ row }) => (
          <span
            className='text-muted-foreground'
            title={format.dateTime(row.original.last_request_at)}
          >
            {formatTimestampRelative(
              row.original.last_request_at,
              'seconds',
              format.locale
            )}
          </span>
        ),
        size: 140,
      },
    ],
    [format, onOpen, t]
  )
}
