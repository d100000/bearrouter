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
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { StaticDataTable, StaticPagination } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import {
  OptionTabs,
  QueryContent,
  useAdminFormat,
  UserPicker,
  type PickedUser,
} from '@/features/subscriptions/admin-ui'
import { useDebounce } from '@/hooks'
import { handleServerError } from '@/lib/handle-server-error'

import { getVipUsers, grantVip, stopVip } from '../api'
import type { VipUser, VipUserPage } from '../types'

const VIP_USERS_QUERY_KEY = ['vip-admin', 'users'] as const
const PAGE_SIZE = 20
const MAX_GRANT_DAYS = 3650

type StatusFilter = 'all' | 'active' | 'expired'

export function VipUsers() {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [status, setStatus] = useState<StatusFilter>('all')
  const [granting, setGranting] = useState<{ user?: PickedUser } | null>(null)
  const [stopping, setStopping] = useState<VipUser | null>(null)
  const search = useDebounce(keyword.trim(), 500)
  const params = {
    p: page,
    page_size: PAGE_SIZE,
    keyword: search || undefined,
    status: status === 'all' ? undefined : status,
  }
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: [...VIP_USERS_QUERY_KEY, params],
    queryFn: () => getVipUsers(params),
    placeholderData: keepPreviousData,
  })

  return (
    <div className='space-y-4'>
      <div className='flex flex-wrap items-center gap-3'>
        <Input
          type='search'
          className='w-full sm:w-64'
          value={keyword}
          aria-label={t('Search users')}
          placeholder={t('Username, email or user ID')}
          onChange={(event) => {
            setKeyword(event.target.value)
            setPage(1)
          }}
        />
        <OptionTabs<StatusFilter>
          aria-label={t('Status')}
          value={status}
          onChange={(next) => {
            setStatus(next)
            setPage(1)
          }}
          options={[
            { value: 'all', label: t('All') },
            { value: 'active', label: t('Active') },
            { value: 'expired', label: t('Expired') },
          ]}
        />
        <Button
          size='sm'
          className='sm:ms-auto'
          onClick={() => setGranting({})}
        >
          {t('Grant VIP')}
        </Button>
      </div>
      <QueryContent query={query} className='space-y-4'>
        {(data) => (
          <VipUserTable
            data={data}
            onPage={setPage}
            onExtend={(user) =>
              setGranting({
                user: { id: user.user_id, username: user.username },
              })
            }
            onStop={setStopping}
          />
        )}
      </QueryContent>
      {granting ? (
        <GrantVipDialog
          user={granting.user}
          onClose={() => setGranting(null)}
        />
      ) : null}
      {stopping ? (
        <StopVipDialog user={stopping} onClose={() => setStopping(null)} />
      ) : null}
    </div>
  )
}

function VipUserTable(props: {
  data: VipUserPage
  onPage: (page: number) => void
  onExtend: (user: VipUser) => void
  onStop: (user: VipUser) => void
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  return (
    <>
      <StaticDataTable
        data={props.data.items ?? []}
        getRowKey={(user) => user.user_id}
        emptyContent={t('No VIP users found')}
        columns={[
          {
            id: 'user',
            header: t('User'),
            cell: (user) => (
              <div className='min-w-0'>
                <div>{user.username}</div>
                <div className='text-muted-foreground text-xs'>
                  {user.email}
                </div>
              </div>
            ),
          },
          {
            id: 'status',
            header: t('Status'),
            cell: (user) => (
              <StatusBadge
                label={user.active ? t('Active') : t('Expired')}
                variant={user.active ? 'success' : 'neutral'}
                copyable={false}
              />
            ),
          },
          {
            id: 'period',
            header: t('Billing period'),
            cell: (user) =>
              user.period ? t(PLAN_PERIOD_LABEL_KEYS[user.period]) : '-',
          },
          {
            id: 'start',
            header: t('Start time'),
            cellClassName: 'whitespace-nowrap',
            cell: (user) => format.date(user.start_time),
          },
          {
            id: 'end',
            header: t('Expires at'),
            cellClassName: 'whitespace-nowrap',
            cell: (user) => format.date(user.end_time),
          },
          {
            id: 'paid',
            header: t('Paid in total'),
            className: 'text-end',
            cellClassName: 'text-end tabular-nums',
            cell: (user) => format.usd(user.paid_total),
          },
          {
            id: 'usage',
            header: t('Balance usage, 30 days'),
            className: 'text-end',
            cellClassName: 'text-end tabular-nums',
            cell: (user) => format.quota(user.wallet_quota_30d),
          },
          {
            id: 'actions',
            header: t('Actions'),
            cell: (user) => (
              <div className='flex gap-2'>
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => props.onExtend(user)}
                >
                  {t('Extend')}
                </Button>
                {user.active ? (
                  <Button
                    size='sm'
                    variant='destructive'
                    onClick={() => props.onStop(user)}
                  >
                    {t('Stop VIP')}
                  </Button>
                ) : null}
              </div>
            ),
          },
        ]}
      />
      {props.data.total > PAGE_SIZE ? (
        <StaticPagination
          total={props.data.total}
          page={props.data.page}
          pageSize={PAGE_SIZE}
          onPage={props.onPage}
        />
      ) : null}
    </>
  )
}

/** Grants a membership, or extends that of the given user. */
function GrantVipDialog(props: { user?: PickedUser; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [picked, setPicked] = useState<PickedUser | null>(null)
  const [text, setText] = useState('30')
  const user = props.user ?? picked
  const days = Number(text)
  const valid = Number.isInteger(days) && days >= 1 && days <= MAX_GRANT_DAYS

  const mutation = useMutation({
    mutationFn: (target: PickedUser) => grantVip(target.id, days),
    onSuccess: () => {
      toast.success(props.user ? t('VIP extended') : t('VIP granted'))
      void queryClient.invalidateQueries({ queryKey: VIP_USERS_QUERY_KEY })
      props.onClose()
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={
        props.user
          ? t('Extend VIP of {{username}}', { username: props.user.username })
          : t('Grant VIP')
      }
      desc={t(
        'Starts now, or adds the days to the end of a running membership. The user pays nothing.'
      )}
      confirmText={props.user ? t('Extend') : t('Grant VIP')}
      disabled={!user || !valid}
      isLoading={mutation.isPending}
      handleConfirm={() => {
        if (user) mutation.mutate(user)
      }}
    >
      <div className='space-y-4'>
        {props.user ? null : (
          <UserPicker id='vip-user' value={picked} onChange={setPicked} />
        )}
        <div className='space-y-1.5'>
          <Label htmlFor='vip-days'>{t('Days to add')}</Label>
          <Input
            id='vip-days'
            type='number'
            min={1}
            max={MAX_GRANT_DAYS}
            value={text}
            aria-invalid={!valid}
            onChange={(event) => setText(event.target.value)}
          />
        </div>
      </div>
    </ConfirmDialog>
  )
}

function StopVipDialog(props: { user: VipUser; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: () => stopVip(props.user.user_id),
    onSuccess: () => {
      toast.success(t('VIP stopped'))
      void queryClient.invalidateQueries({ queryKey: VIP_USERS_QUERY_KEY })
      props.onClose()
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={t('Stop VIP of {{username}}?', { username: props.user.username })}
      desc={t('The discounts end now. The payment is not refunded.')}
      confirmText={t('Stop VIP')}
      destructive
      isLoading={mutation.isPending}
      handleConfirm={() => mutation.mutate()}
    />
  )
}
