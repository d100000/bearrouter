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
import { getRouteApi } from '@tanstack/react-router'
import type { OnChangeFn, SortingState } from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'

import {
  DataTablePage,
  DataTableRow,
  useDataTable,
} from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useAdminPlans } from '@/features/subscriptions/hooks/use-admin-plans'
import { useMediaQuery } from '@/hooks'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { getSubscribers, SUBSCRIBERS_QUERY_KEY } from '../api'
import {
  getSubscriberStatusLabels,
  getSubscriberTagLabels,
} from '../lib/labels'
import {
  SUBSCRIBER_STATUSES,
  SUBSCRIBER_TAGS,
  type Subscriber,
  type SubscriberSort,
} from '../types'
import { useSubscribersColumns } from './subscribers-columns'

const route = getRouteApi('/_authenticated/subscribers/')
const NO_SUBSCRIBERS: Subscriber[] = []

export function SubscribersTable(props: {
  onOpen: (subscriber: Subscriber) => void
}) {
  const { t } = useTranslation()
  const isMobile = useMediaQuery('(max-width: 640px)')
  const columns = useSubscribersColumns(props.onOpen)
  const search = route.useSearch()
  const navigate = route.useNavigate()
  const plansQuery = useAdminPlans()
  const tagLabels = getSubscriberTagLabels(t)
  const statusLabels = getSubscriberStatusLabels(t)

  const {
    globalFilter,
    onGlobalFilterChange,
    columnFilters,
    onColumnFiltersChange,
    pagination,
    onPaginationChange,
    ensurePageInRange,
  } = useTableUrlState({
    search,
    navigate,
    pagination: { defaultPage: 1, defaultPageSize: isMobile ? 10 : 20 },
    globalFilter: { enabled: true, key: 'filter' },
    columnFilters: [
      { columnId: 'plan', searchKey: 'plan', type: 'array' },
      { columnId: 'status', searchKey: 'status', type: 'array' },
      { columnId: 'tag', searchKey: 'tag', type: 'array' },
    ],
  })

  const params = {
    p: pagination.pageIndex + 1,
    page_size: pagination.pageSize,
    keyword: search.filter?.trim() || undefined,
    plan_id: search.plan?.[0] ? Number(search.plan[0]) : undefined,
    status: search.status?.[0],
    tag: search.tag?.[0],
    loss: search.loss || undefined,
    sort: search.sort,
    order: search.sort ? search.order : undefined,
  }
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: [...SUBSCRIBERS_QUERY_KEY, 'list', params],
    queryFn: () => getSubscribers(params),
    placeholderData: (previous) => previous,
  })

  const sorting: SortingState = search.sort
    ? [{ id: search.sort, desc: search.order === 'desc' }]
    : []
  const handleSortingChange: OnChangeFn<SortingState> = (updater) => {
    const next = typeof updater === 'function' ? updater(sorting) : updater
    void navigate({
      search: (previous) => ({
        ...previous,
        page: undefined,
        sort: next[0]?.id as SubscriberSort | undefined,
        order: next[0]?.desc ? ('desc' as const) : ('asc' as const),
      }),
      replace: true,
    })
  }

  const { table } = useDataTable({
    data: query.data?.items ?? NO_SUBSCRIBERS,
    columns,
    getRowId: (row) => String(row.user_id),
    columnFilters,
    globalFilter,
    pagination,
    sorting,
    onPaginationChange,
    onGlobalFilterChange,
    onColumnFiltersChange,
    onSortingChange: handleSortingChange,
    manualPagination: true,
    manualFiltering: true,
    manualSorting: true,
    totalCount: query.data?.total ?? 0,
    ensurePageInRange,
  })

  if (query.isError && !query.data) {
    return (
      <ErrorState
        title={t('Could not load the data')}
        description={getServerErrorMessage(query.error)}
        onRetry={() => void query.refetch()}
      />
    )
  }

  return (
    <DataTablePage
      table={table}
      columns={columns}
      isLoading={query.isLoading}
      isFetching={query.isFetching}
      emptyTitle={t('No subscribers found')}
      emptyDescription={t('Try adjusting your search or filters.')}
      skeletonKeyPrefix='subscribers-skeleton'
      applyHeaderSize
      pinnedColumns={[{ columnId: 'tag', side: 'left' }]}
      renderRow={(row, helpers) => (
        <DataTableRow
          key={row.id}
          row={row}
          className='cursor-pointer'
          getColumnClassName={(columnId) => helpers.getCellClassName(columnId)}
          cellRenderColumns={columns}
          onClick={(event) => {
            // The name is a button for keyboard users and opens it by itself.
            const target = event.target as HTMLElement
            if (!target.closest('button, a')) props.onOpen(row.original)
          }}
        />
      )}
      toolbarProps={{
        searchPlaceholder: t('Filter by username, email or user ID...'),
        searchDebounceMs: 500,
        filters: [
          {
            columnId: 'plan',
            title: t('Plan'),
            options: (plansQuery.data ?? []).map(({ plan }) => ({
              label: plan.title,
              value: String(plan.id),
            })),
            singleSelect: true,
            translateOptionLabels: false,
          },
          {
            columnId: 'status',
            title: t('Status'),
            options: SUBSCRIBER_STATUSES.map((status) => ({
              label: statusLabels[status].label,
              value: status,
            })),
            singleSelect: true,
            translateOptionLabels: false,
          },
          {
            columnId: 'tag',
            title: t('Tag'),
            options: SUBSCRIBER_TAGS.map((tag) => ({
              label: tagLabels[tag].label,
              value: tag,
            })),
            singleSelect: true,
            translateOptionLabels: false,
          },
        ],
        additionalSearch: (
          <Label className='text-muted-foreground h-8 gap-2 text-sm font-normal'>
            <Switch
              checked={search.loss === true}
              onCheckedChange={(loss) =>
                void navigate({
                  search: (previous) => ({
                    ...previous,
                    page: undefined,
                    loss: loss || undefined,
                  }),
                  replace: true,
                })
              }
            />
            {t('Only at a loss')}
          </Label>
        ),
        hasAdditionalFilters: search.loss === true,
        onReset: () =>
          void navigate({
            search: (previous) => ({
              pageSize: previous.pageSize,
              sort: previous.sort,
              order: previous.order,
            }),
            replace: true,
          }),
      }}
    />
  )
}
