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
import { getRouteApi } from '@tanstack/react-router'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { DataTablePage, useDataTable } from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { useAdminPlans } from '../hooks/use-admin-plans'
import type { AdminPlanRecord } from '../types'
import { useSubscriptionsColumns } from './subscriptions-columns'
import { useSubscriptions } from './subscriptions-provider'

const route = getRouteApi('/_authenticated/subscriptions/')
const NO_PLANS: AdminPlanRecord[] = []

export function SubscriptionsTable() {
  const { t } = useTranslation()
  const columns = useSubscriptionsColumns()
  const { setOpen, setCurrentRow, complianceConfirmed } = useSubscriptions()
  const { plan: linkedPlanId } = route.useSearch()
  const navigate = route.useNavigate()
  const query = useAdminPlans()
  const plans = query.data ?? NO_PLANS

  // Another page can link straight to the editor of one plan. The link is
  // used once, so closing the editor does not open it again.
  useEffect(() => {
    if (!linkedPlanId || !query.data || !complianceConfirmed) return
    const record = query.data.find((item) => item.plan.id === linkedPlanId)
    if (record) {
      setCurrentRow(record)
      setOpen('update')
    }
    void navigate({
      search: (previous) => ({ ...previous, plan: undefined }),
      replace: true,
    })
  }, [
    complianceConfirmed,
    linkedPlanId,
    navigate,
    query.data,
    setCurrentRow,
    setOpen,
  ])

  const { table } = useDataTable({
    data: plans,
    columns,
    enableSorting: false,
    withPaginationRowModel: false,
    withFilteredRowModel: false,
    withFacetedRowModel: false,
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
      emptyTitle={t('No subscription plans yet')}
      emptyDescription={t(
        'Click "Create Plan" to create your first subscription plan'
      )}
      skeletonKeyPrefix='subscriptions-skeleton'
      showPagination={false}
      applyHeaderSize
    />
  )
}
