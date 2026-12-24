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
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticDataTable, StaticPagination } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Input } from '@/components/ui/input'
import { localizedField } from '@/features/plans'
import { getOrderTypeLabels } from '@/features/subscribers/lib/labels'
import { QueryContent, useAdminFormat } from '@/features/subscriptions/admin-ui'
import { useDebounce } from '@/hooks'

import { AFFILIATE_PAGE_SIZE, listSubscriptionCommissions } from '../api'

/** Commissions paid for subscription orders, newest first. */
export function SubscriptionCommissions() {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const orderTypes = getOrderTypeLabels(t)
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(1)
  const search = useDebounce(keyword.trim(), 500)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['affiliate-board', 'subscription-commissions', search, page],
    queryFn: () => listSubscriptionCommissions(search, page),
    placeholderData: keepPreviousData,
  })

  return (
    <div className='space-y-4'>
      <Input
        type='search'
        className='w-full sm:w-72'
        value={keyword}
        maxLength={64}
        aria-label={t('Search commissions')}
        placeholder={t('Inviter, invitee or order number')}
        onChange={(event) => {
          setKeyword(event.target.value)
          setPage(1)
        }}
      />
      <QueryContent query={query} className='space-y-3'>
        {(data) => (
          <>
            <StaticDataTable
              data={data.items}
              getRowKey={(row) => row.id}
              emptyContent={
                <EmptyState title={t('No subscription commissions')} />
              }
              columns={[
                {
                  id: 'time',
                  header: t('Time'),
                  cellClassName: 'whitespace-nowrap',
                  cell: (row) => format.dateTime(row.created_at),
                },
                {
                  id: 'inviter',
                  header: t('Inviter'),
                  cell: (row) => row.inviter_name || `#${row.inviter_id}`,
                },
                {
                  id: 'invitee',
                  header: t('Invitee'),
                  cell: (row) => row.invitee_name || `#${row.invitee_id}`,
                },
                {
                  id: 'order',
                  header: t('Subscription order'),
                  cell: (row) => {
                    const plan = { title: row.plan_title, i18n: row.plan_i18n }
                    return (
                      <div>
                        <div>
                          {orderTypes[row.order_type] ?? row.order_type}
                          {' · '}
                          {localizedField(plan, 'title', format.language)}
                        </div>
                        <div className='text-muted-foreground text-xs break-all'>
                          {row.trade_no}
                        </div>
                      </div>
                    )
                  },
                },
                {
                  id: 'amount',
                  header: t('Amount paid'),
                  className: 'text-end',
                  cellClassName: 'text-end tabular-nums',
                  cell: (row) => format.usd(row.amount),
                },
                {
                  id: 'ratio',
                  header: t('Commission ratio'),
                  className: 'text-end',
                  cellClassName: 'text-end tabular-nums',
                  cell: (row) => format.share(row.ratio / 100),
                },
                {
                  id: 'commission',
                  header: t('Commission'),
                  className: 'text-end',
                  cellClassName: 'text-end tabular-nums',
                  cell: (row) => format.quota(row.commission_quota),
                },
              ]}
            />
            {data.total > AFFILIATE_PAGE_SIZE ? (
              <StaticPagination
                total={data.total}
                page={page}
                pageSize={AFFILIATE_PAGE_SIZE}
                onPage={setPage}
              />
            ) : null}
          </>
        )}
      </QueryContent>
    </div>
  )
}
