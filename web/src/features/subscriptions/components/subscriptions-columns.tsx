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
import { Pencil } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  getPlanPrice,
  localizedField,
  PLAN_PERIOD_UNIT_KEYS,
  PLAN_PERIODS,
} from '@/features/plans'
import { formatFixedUSD } from '@/lib/currency'

import { useAdminFormat } from '../admin-ui'
import type { AdminPlanRecord } from '../types'
import { useSubscriptions } from './subscriptions-provider'

export function useSubscriptionsColumns(): ColumnDef<AdminPlanRecord>[] {
  const { t, i18n } = useTranslation()
  const format = useAdminFormat()
  const { setOpen, setCurrentRow, complianceConfirmed } = useSubscriptions()
  const language = i18n.resolvedLanguage || i18n.language

  return useMemo((): ColumnDef<AdminPlanRecord>[] => {
    const limit = (value: number, show: (value: number) => string) =>
      value > 0 ? show(value) : t('Unlimited')

    return [
      {
        accessorFn: (row) => row.plan.title,
        id: 'title',
        header: t('Plan'),
        meta: { mobileTitle: true },
        cell: ({ row }) => {
          const { plan } = row.original
          const subtitle = localizedField(plan, 'subtitle', language)
          return (
            <div className='min-w-0'>
              <div className='flex items-center gap-2'>
                <span className='truncate'>
                  {localizedField(plan, 'title', language)}
                </span>
                {plan.recommended ? (
                  <span className='text-warning shrink-0 text-xs'>
                    {t('Recommended')}
                  </span>
                ) : null}
              </div>
              {subtitle ? (
                <div className='text-muted-foreground truncate text-xs'>
                  {subtitle}
                </div>
              ) : null}
            </div>
          )
        },
        size: 220,
      },
      {
        accessorFn: (row) => row.plan.level_rank,
        id: 'level_rank',
        header: t('Level'),
        cell: ({ row }) => format.number(row.original.plan.level_rank),
        size: 70,
      },
      {
        id: 'prices',
        header: t('Price'),
        cell: ({ row }) => {
          const { plan } = row.original
          const periods = PLAN_PERIODS.filter(
            (period) => getPlanPrice(plan, period) !== null
          )
          if (periods.length === 0) {
            return (
              <span className='text-muted-foreground'>{t('Not on sale')}</span>
            )
          }
          return (
            <div className='tabular-nums'>
              {periods.map((period) => (
                <div key={period} className='whitespace-nowrap'>
                  {formatFixedUSD(getPlanPrice(plan, period) ?? 0)}
                  <span className='text-muted-foreground ms-1 text-xs'>
                    {t(PLAN_PERIOD_UNIT_KEYS[period])}
                  </span>
                </div>
              ))}
            </div>
          )
        },
        size: 140,
      },
      {
        id: 'quotas',
        header: t('Quota: 5 hours / week / month'),
        cell: ({ row }) => {
          const { plan } = row.original
          return (
            <span className='tabular-nums'>
              {[
                plan.window_5h_quota,
                plan.window_week_quota,
                plan.window_month_quota,
              ]
                .map((quota) => limit(quota, format.quota))
                .join(' / ')}
            </span>
          )
        },
        size: 240,
      },
      {
        id: 'limits',
        header: t('Concurrency / RPM'),
        meta: { mobileHidden: true },
        cell: ({ row }) => (
          <span className='tabular-nums'>
            {[row.original.plan.max_concurrency, row.original.plan.rpm]
              .map((value) => limit(value, format.number))
              .join(' / ')}
          </span>
        ),
        size: 150,
      },
      {
        accessorFn: (row) => row.active_count,
        id: 'active_count',
        header: t('Active subscribers'),
        cell: ({ row }) => format.number(row.original.active_count),
        size: 130,
      },
      {
        accessorFn: (row) => row.plan.commission_ratio,
        id: 'commission_ratio',
        header: t('Commission'),
        meta: { mobileHidden: true },
        cell: ({ row }) =>
          format.share((row.original.plan.commission_ratio ?? 0) / 100),
        size: 110,
      },
      {
        accessorFn: (row) => row.plan.enabled,
        id: 'enabled',
        header: t('On sale'),
        meta: { mobileBadge: true },
        cell: ({ row }) => (
          <Switch
            checked={row.original.plan.enabled}
            disabled={!complianceConfirmed}
            aria-label={t('On sale: {{plan}}', {
              plan: row.original.plan.title,
            })}
            onCheckedChange={() => {
              setCurrentRow(row.original)
              setOpen('toggle-status')
            }}
          />
        ),
        size: 90,
      },
      {
        id: 'actions',
        header: () => t('Actions'),
        cell: ({ row }) => (
          <Button
            variant='outline'
            size='sm'
            disabled={!complianceConfirmed}
            onClick={() => {
              setCurrentRow(row.original)
              setOpen('update')
            }}
          >
            <Pencil aria-hidden='true' />
            {t('Edit')}
          </Button>
        ),
        meta: { pinned: 'right' as const },
        size: 110,
      },
    ]
  }, [complianceConfirmed, format, language, setCurrentRow, setOpen, t])
}
