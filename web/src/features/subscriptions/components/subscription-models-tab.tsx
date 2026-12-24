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
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { ColumnDef, ColumnFiltersState } from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { DataTablePage, useDataTable } from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { Switch } from '@/components/ui/switch'
import { localizedField } from '@/features/plans'
import { handleServerError } from '@/lib/handle-server-error'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { useAdminFormat } from '../admin-ui'
import { setSubscriptionModelEligible } from '../api'
import {
  SUBSCRIPTION_MODELS_QUERY_KEY,
  useAdminPlans,
  useSubscriptionModels,
} from '../hooks/use-admin-plans'
import type { SubscriptionModel } from '../types'

const NO_MODELS: SubscriptionModel[] = []
const NO_FILTERS: ColumnFiltersState = []

/** One switch per model: may a subscription pay for it at all. */
export function SubscriptionModelsTab() {
  const { t, i18n } = useTranslation()
  const format = useAdminFormat()
  const language = i18n.resolvedLanguage || i18n.language
  const queryClient = useQueryClient()
  const query = useSubscriptionModels()
  const plansQuery = useAdminPlans()
  const [turningOff, setTurningOff] = useState<SubscriptionModel | null>(null)

  const mutation = useMutation({
    mutationFn: (model: SubscriptionModel) =>
      setSubscriptionModelEligible(model.model, !model.eligible),
    onSuccess: (_result, model) => {
      toast.success(
        model.eligible
          ? t('{{model}} now uses balance only', { model: model.model })
          : t('{{model}} can now be used with a subscription', {
              model: model.model,
            })
      )
      setTurningOff(null)
      void queryClient.invalidateQueries({
        queryKey: SUBSCRIPTION_MODELS_QUERY_KEY,
      })
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })
  const { mutate, isPending } = mutation
  const [search, setSearch] = useState('')

  const planNames = useMemo(
    () =>
      new Map(
        plansQuery.data?.map(({ plan }) => [
          plan.id,
          localizedField(plan, 'title', language),
        ])
      ),
    [language, plansQuery.data]
  )

  const columns = useMemo((): ColumnDef<SubscriptionModel>[] => {
    const listPlans = (model: SubscriptionModel) =>
      model.plan_ids.map((id) => planNames.get(id) ?? `#${id}`).join(', ')
    return [
      {
        accessorKey: 'model',
        header: t('Model'),
        meta: { mobileTitle: true },
        size: 280,
      },
      {
        id: 'plans',
        header: t('Plans that include it'),
        cell: ({ row }) => listPlans(row.original) || '-',
        size: 260,
      },
      {
        accessorKey: 'active_users',
        header: t('Subscribers using it'),
        cell: ({ row }) => format.number(row.original.active_users),
        size: 150,
      },
      {
        accessorKey: 'eligible',
        header: t('Usable with a subscription'),
        meta: { mobileBadge: true },
        cell: ({ row }) => (
          <Switch
            checked={row.original.eligible}
            disabled={isPending}
            aria-label={t('Usable with a subscription: {{model}}', {
              model: row.original.model,
            })}
            onCheckedChange={(eligible) => {
              if (eligible) mutate(row.original)
              else setTurningOff(row.original)
            }}
          />
        ),
        size: 190,
      },
    ]
  }, [format, isPending, mutate, planNames, t])

  const { table } = useDataTable({
    data: query.data ?? NO_MODELS,
    columns,
    enableSorting: false,
    columnFilters: NO_FILTERS,
    globalFilter: search,
    onGlobalFilterChange: setSearch,
    autoResetPageIndex: false,
    getRowId: (row) => row.model,
    globalFilterFn: (row, _columnId, value) =>
      row.original.model
        .toLowerCase()
        .includes(String(value).trim().toLowerCase()),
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
    <>
      <DataTablePage
        table={table}
        columns={columns}
        isLoading={query.isLoading}
        emptyTitle={t('No models found')}
        toolbarProps={{
          searchPlaceholder: t('Search models...'),
          hideViewOptions: true,
        }}
        skeletonKeyPrefix='subscription-models-skeleton'
        applyHeaderSize
      />
      <ConfirmDialog
        open={turningOff !== null}
        onOpenChange={(open) => {
          if (!open) setTurningOff(null)
        }}
        title={t('Stop using {{model}} with subscriptions?', {
          model: turningOff?.model,
        })}
        desc={t(
          'Requests to this model will be paid from the balance. Running subscriptions that already include it keep it until they end.'
        )}
        confirmText={t('Turn off')}
        destructive
        isLoading={isPending}
        handleConfirm={() => {
          if (turningOff) mutate(turningOff)
        }}
      >
        {turningOff ? (
          <dl className='space-y-2 text-sm'>
            <div>
              <dt className='text-muted-foreground text-xs'>
                {t('Affected plans')}
              </dt>
              <dd>
                {turningOff.plan_ids.length > 0
                  ? turningOff.plan_ids
                      .map((id) => planNames.get(id) ?? `#${id}`)
                      .join(', ')
                  : t('None')}
              </dd>
            </div>
            <div>
              <dt className='text-muted-foreground text-xs'>
                {t('Subscribers using it')}
              </dt>
              <dd>{format.number(turningOff.active_users)}</dd>
            </div>
          </dl>
        ) : null}
      </ConfirmDialog>
    </>
  )
}
