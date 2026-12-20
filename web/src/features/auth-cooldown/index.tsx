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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  StaticDataTable,
  StaticPagination,
  useLastPage,
} from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout'
import { LoadingState } from '@/components/loading-state'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatCooldown } from '@/features/auth/lib/auth-cooldown'
import { formatTimestamp } from '@/lib/format'

import {
  COOLDOWN_PAGE_SIZE,
  listActiveCooldowns,
  listCooldownRecords,
  releaseCooldown,
  type ActiveCooldown,
  type CooldownFilter,
} from './api'

function ActiveCooldowns(props: {
  filter: CooldownFilter
  onPage: (page: number) => void
}) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const [releasing, setReleasing] = useState<ActiveCooldown | null>(null)
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['auth-cooldown', 'active', props.filter],
    queryFn: () => listActiveCooldowns(props.filter),
    refetchInterval: 30000,
  })
  // The offset to the server clock is taken when a response arrives.
  const { dataUpdatedAt } = query
  useEffect(() => setNow(Date.now()), [dataUpdatedAt])
  const release = useMutation({
    mutationFn: (row: ActiveCooldown) => releaseCooldown(row.id),
    onSuccess: () => toast.success(t('Cooldown released')),
    // A release that fails, such as one of a cooldown that has just ended,
    // closes the dialog and reloads the list as well.
    onSettled: () => {
      setReleasing(null)
      void client.invalidateQueries({ queryKey: ['auth-cooldown'] })
    },
  })
  useLastPage(
    query.data?.total,
    props.filter.page,
    COOLDOWN_PAGE_SIZE,
    props.onPage
  )
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />
  const offset = query.data.clockOffset
  const remaining = (row: ActiveCooldown) =>
    Math.ceil((row.cooldown_until * 1000 - (now + offset)) / 1000)
  return (
    <div className='space-y-3'>
      <StaticDataTable
        // A row whose time is up leaves the list before the next refresh.
        data={query.data.items.filter((row) => remaining(row) > 0)}
        getRowKey={(row) => row.id}
        emptyContent={
          <EmptyState
            title={t('No address is cooling down')}
            description={t(
              'An address appears here after repeated failed sign-ins or sign-ups.'
            )}
          />
        }
        columns={[
          {
            id: 'address',
            header: t('IP address'),
            cell: (row) => <span className='font-mono'>{row.address}</span>,
          },
          {
            id: 'flow',
            header: t('Type'),
            cell: (row) =>
              row.flow === 'register' ? t('Sign-up') : t('Sign-in'),
          },
          {
            id: 'strike',
            header: t('Round'),
            cell: (row) => t('Round {{count}}', { count: row.strikes }),
          },
          {
            id: 'remaining',
            header: t('Time left'),
            cell: (row) => (
              <span className='tabular-nums'>
                {formatCooldown(remaining(row))}
              </span>
            ),
          },
          {
            id: 'until',
            header: t('Ends at'),
            cell: (row) => formatTimestamp(row.cooldown_until),
          },
          {
            id: 'actions',
            header: t('Actions'),
            cell: (row) => (
              <Button
                variant='outline'
                size='sm'
                onClick={() => setReleasing(row)}
              >
                {t('Release')}
              </Button>
            ),
          },
        ]}
      />
      <StaticPagination
        total={query.data.total}
        page={props.filter.page}
        pageSize={COOLDOWN_PAGE_SIZE}
        onPage={props.onPage}
      />
      <ConfirmDialog
        open={releasing !== null}
        onOpenChange={(open) => !open && setReleasing(null)}
        title={t('Release this cooldown?')}
        desc={t(
          '{{address}} can try again at once, and its next cooldown starts at the first length.',
          { address: releasing?.address ?? '' }
        )}
        confirmText={t('Release')}
        isLoading={release.isPending}
        handleConfirm={() => releasing && release.mutate(releasing)}
      />
    </div>
  )
}

function CooldownHistory(props: {
  filter: CooldownFilter
  onPage: (page: number) => void
}) {
  const { t } = useTranslation()
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['auth-cooldown', 'records', props.filter],
    queryFn: () => listCooldownRecords(props.filter),
  })
  useLastPage(
    query.data?.total,
    props.filter.page,
    COOLDOWN_PAGE_SIZE,
    props.onPage
  )
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />
  const serverNow = (Date.now() + query.data.clockOffset) / 1000
  return (
    <div className='space-y-3'>
      <StaticDataTable
        data={query.data.items}
        getRowKey={(row) => row.id}
        emptyContent={<EmptyState title={t('No cooldown records yet')} />}
        columns={[
          {
            id: 'address',
            header: t('IP address'),
            cell: (row) => <span className='font-mono'>{row.address}</span>,
          },
          {
            id: 'flow',
            header: t('Type'),
            cell: (row) =>
              row.flow === 'register' ? t('Sign-up') : t('Sign-in'),
          },
          {
            id: 'strike',
            header: t('Round'),
            cell: (row) => t('Round {{count}}', { count: row.strike }),
          },
          {
            id: 'failures',
            header: t('Failed attempts'),
            cell: (row) => row.failures,
          },
          {
            id: 'length',
            header: t('Cooldown length'),
            cell: (row) => formatCooldown(row.ends_at - row.started_at),
          },
          {
            id: 'started',
            header: t('Started at'),
            cell: (row) => formatTimestamp(row.started_at),
          },
          {
            id: 'ended',
            header: t('Ends at'),
            cell: (row) => formatTimestamp(row.released_at || row.ends_at),
          },
          {
            id: 'status',
            header: t('Status'),
            cell: (row) => {
              if (row.released_at > 0) {
                return (
                  <StatusBadge
                    variant='info'
                    copyable={false}
                    label={t('Released by admin #{{id}}', {
                      id: row.released_by,
                    })}
                  />
                )
              }
              return row.ends_at > serverNow ? (
                <StatusBadge
                  variant='warning'
                  copyable={false}
                  label={t('In cooldown')}
                />
              ) : (
                <StatusBadge
                  variant='neutral'
                  copyable={false}
                  label={t('Ended')}
                />
              )
            },
          },
        ]}
      />
      <StaticPagination
        total={query.data.total}
        page={props.filter.page}
        pageSize={COOLDOWN_PAGE_SIZE}
        onPage={props.onPage}
      />
    </div>
  )
}

/** Admin board of the addresses refused after repeated sign-in or sign-up failures. */
export function AuthCooldowns() {
  const { t } = useTranslation()
  const [tab, setTab] = useState('active')
  const [flow, setFlow] = useState('')
  const [address, setAddress] = useState('')
  const [filter, setFilter] = useState<CooldownFilter>({
    flow: '',
    address: '',
    page: 1,
  })
  const setPage = useCallback(
    (page: number) => setFilter((current) => ({ ...current, page })),
    []
  )
  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>
        {t('Sign-in Cooldowns')}
      </SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <div className='min-w-0 space-y-5'>
          <p className='text-muted-foreground text-sm'>
            {t(
              'An IP address that keeps failing to sign in or sign up is refused for a while. The limits are set under System Settings, Authentication.'
            )}
          </p>
          <form
            className='flex flex-wrap items-end gap-3 rounded-lg border p-3'
            onSubmit={(event) => {
              event.preventDefault()
              setFilter({ flow, address: address.trim(), page: 1 })
            }}
          >
            <div className='w-full space-y-1.5 sm:w-auto'>
              <Label htmlFor='cooldown-flow'>{t('Type')}</Label>
              <NativeSelect
                id='cooldown-flow'
                value={flow}
                onChange={(event) => setFlow(event.target.value)}
              >
                <NativeSelectOption value=''>{t('All')}</NativeSelectOption>
                <NativeSelectOption value='login'>
                  {t('Sign-in')}
                </NativeSelectOption>
                <NativeSelectOption value='register'>
                  {t('Sign-up')}
                </NativeSelectOption>
              </NativeSelect>
            </div>
            <div className='w-full min-w-0 space-y-1.5 sm:w-72'>
              <Label htmlFor='cooldown-address'>{t('IP address')}</Label>
              <Input
                id='cooldown-address'
                value={address}
                maxLength={64}
                onChange={(event) => setAddress(event.target.value)}
                placeholder={t('Starts with, for example 203.0.113.')}
              />
            </div>
            <Button type='submit' size='sm'>
              {t('Search')}
            </Button>
          </form>
          <Tabs
            value={tab}
            onValueChange={(value) => {
              // Each list starts at its first page: the other one may have
              // fewer pages.
              setTab(value)
              setPage(1)
            }}
          >
            <TabsList>
              <TabsTrigger value='active'>{t('In cooldown')}</TabsTrigger>
              <TabsTrigger value='records'>{t('Cooldown history')}</TabsTrigger>
            </TabsList>
            <TabsContent value='active' className='pt-3'>
              <ActiveCooldowns filter={filter} onPage={setPage} />
            </TabsContent>
            <TabsContent value='records' className='pt-3'>
              <CooldownHistory filter={filter} onPage={setPage} />
            </TabsContent>
          </Tabs>
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
