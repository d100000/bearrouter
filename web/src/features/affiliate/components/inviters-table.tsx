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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  StaticPagination,
  useLastPage,
} from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import { UserAffiliateDialog } from '@/features/users/components/dialogs/user-affiliate-dialog'
import { UserCommissionCell } from '@/features/users/components/user-commission-cell'
import { formatQuota } from '@/lib/format'

import {
  AFFILIATE_PAGE_SIZE,
  listAffiliateInviters,
  type AffiliateInviter,
  type InviterFilter,
} from '../api'
import { AccountCell } from './account-cell'
import { InviteesDialog } from './invitees-dialog'

interface InvitersTableProps {
  filter: InviterFilter
  onPage: (page: number) => void
}

/** The inviter list with each account's ratio, invitations, totals and actions. */
export function InvitersTable(props: InvitersTableProps) {
  const { t } = useTranslation()
  const client = useQueryClient()
  // The row stays set while its dialog closes.
  const [editing, setEditing] = useState<AffiliateInviter | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [viewing, setViewing] = useState<AffiliateInviter | null>(null)
  const [viewOpen, setViewOpen] = useState(false)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['affiliate-board', 'inviters', props.filter],
    queryFn: () => listAffiliateInviters(props.filter),
  })
  useLastPage(
    query.data?.total,
    props.filter.page,
    AFFILIATE_PAGE_SIZE,
    props.onPage
  )
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />
  return (
    <div className='space-y-3'>
      <StaticDataTable
        data={query.data.items}
        getRowKey={(row) => row.id}
        emptyContent={
          props.filter.keyword === '' ? (
            <EmptyState
              title={t('No inviters yet')}
              description={t(
                'An account appears here once someone signs up through its invitation link, or once it is given a level or a ratio of its own.'
              )}
            />
          ) : (
            <EmptyState title={t('No inviter matches the search')} />
          )
        }
        columns={[
          {
            id: 'account',
            header: t('User'),
            cell: (row) => <AccountCell account={row} />,
          },
          {
            id: 'ratio',
            header: t('Commission ratio'),
            cell: (row) => <UserCommissionCell user={row} showTotals={false} />,
          },
          {
            id: 'invites',
            header: t('Invitees'),
            cell: (row) => (
              <span className='tabular-nums'>
                {row.affiliate.invite_count ?? 0}
              </span>
            ),
          },
          {
            id: 'spending',
            header: t('Invitee spending'),
            cell: (row) => (
              <span className='tabular-nums'>
                {formatQuota(row.affiliate.invitee_consumed)}
              </span>
            ),
          },
          {
            id: 'commission',
            header: t('Commission earned'),
            cell: (row) => (
              <span className='tabular-nums'>
                {formatQuota(row.affiliate.commission_total)}
              </span>
            ),
          },
          {
            id: 'balance',
            header: t('Reward balance'),
            cell: (row) => (
              <span className='tabular-nums'>{formatQuota(row.aff_quota)}</span>
            ),
          },
          {
            id: 'actions',
            header: t('Actions'),
            cell: (row) => (
              <div className='flex flex-wrap gap-2'>
                <Button
                  variant='outline'
                  size='sm'
                  aria-label={t('View the invitees of {{username}}', {
                    username: row.username,
                  })}
                  onClick={() => {
                    setViewing(row)
                    setViewOpen(true)
                  }}
                >
                  {t('View invitees')}
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  aria-label={t('Commission settings of {{username}}', {
                    username: row.username,
                  })}
                  onClick={() => {
                    setEditing(row)
                    setEditOpen(true)
                  }}
                >
                  {t('Commission settings')}
                </Button>
              </div>
            ),
          },
        ]}
      />
      <StaticPagination
        total={query.data.total}
        page={props.filter.page}
        pageSize={AFFILIATE_PAGE_SIZE}
        onPage={props.onPage}
      />
      {editing ? (
        <UserAffiliateDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          user={editing}
          onSuccess={() =>
            void client.invalidateQueries({ queryKey: ['affiliate-board'] })
          }
        />
      ) : null}
      <InviteesDialog
        open={viewOpen}
        onOpenChange={setViewOpen}
        inviter={viewing}
      />
    </div>
  )
}
