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
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  StaticPagination,
  useLastPage,
} from '@/components/data-table'
import { Dialog } from '@/components/dialog'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { StatusBadge } from '@/components/status-badge'
import { formatQuota, formatTimestamp } from '@/lib/format'

import {
  AFFILIATE_PAGE_SIZE,
  listAffiliateInvitees,
  type AffiliateInviter,
} from '../api'
import { AccountCell } from './account-cell'

function InviteeList(props: { inviterId: number }) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['affiliate-board', 'invitees', props.inviterId, page],
    queryFn: () => listAffiliateInvitees(props.inviterId, page),
  })
  useLastPage(query.data?.total, page, AFFILIATE_PAGE_SIZE, setPage)
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />
  return (
    <div className='space-y-3'>
      <StaticDataTable
        data={query.data.items}
        getRowKey={(row) => row.id}
        emptyContent={<EmptyState title={t('No invited accounts')} />}
        columns={[
          {
            id: 'account',
            header: t('User'),
            cell: (row) => <AccountCell account={row} />,
          },
          {
            id: 'registered',
            header: t('Registered at'),
            cell: (row) =>
              row.created_at > 0 ? formatTimestamp(row.created_at) : '—',
          },
          {
            id: 'spending',
            header: t('Spending'),
            cell: (row) => (
              <span className='tabular-nums'>
                {formatQuota(row.used_quota)}
              </span>
            ),
          },
          {
            id: 'commission',
            header: t('Commission'),
            cell: (row) => (
              <span className='tabular-nums'>
                {formatQuota(row.commission)}
              </span>
            ),
          },
          {
            id: 'settled',
            header: t('Last settled'),
            cell: (row) =>
              row.tracked ? (
                formatTimestamp(row.settled_at)
              ) : (
                <StatusBadge
                  variant='neutral'
                  copyable={false}
                  label={t('Not counted yet')}
                />
              ),
          },
        ]}
      />
      <StaticPagination
        total={query.data.total}
        page={page}
        pageSize={AFFILIATE_PAGE_SIZE}
        onPage={setPage}
      />
    </div>
  )
}

interface InviteesDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The inviter whose invitees are listed; kept while the dialog closes. */
  inviter: Pick<AffiliateInviter, 'id' | 'username'> | null
}

/** The accounts one inviter brought in, with what each has spent and earned the inviter. */
export function InviteesDialog(props: InviteesDialogProps) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Accounts invited by {{username}}', {
        username: props.inviter?.username ?? '',
      })}
      description={t(
        'Spending covered by the sign-up gift and spending from before the commission was switched on earn nothing.'
      )}
      contentClassName='sm:max-w-3xl'
    >
      {props.inviter ? (
        // Another inviter's list starts at its first page.
        <InviteeList key={props.inviter.id} inviterId={props.inviter.id} />
      ) : null}
    </Dialog>
  )
}
