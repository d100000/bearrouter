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
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  PLAN_PERIOD_UNIT_KEYS,
  pickLocalized,
  type PlanPeriod,
} from '@/features/plans'
import { usePricingData } from '@/features/pricing/hooks/use-pricing-data'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { vipQueryOptions } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDate } from '../lib/format'
import { getVipModelPrices, getVipPeriods } from '../lib/vip-prices'
import type { VipDiscount } from '../types'
import { ResponsiveTable, type ResponsiveColumn } from './responsive-table'
import { Section } from './stat'

/** VIP membership: status, price and what each model costs with it. */
export function VipSection(props: { onBuy: (period: PlanPeriod) => void }) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const query = useQuery(vipQueryOptions)

  if (query.isPending) return <Skeleton className='h-40 w-full' />
  if (query.isError) {
    return (
      <ErrorState
        className='min-h-40'
        title={t('VIP could not be loaded')}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const vip = query.data
  if (!vip.enabled && !vip.active) return null
  const copy = pickLocalized(vip, ['name', 'description'], language)
  const periods = getVipPeriods(vip)
  const discounts = vip.discounts ?? []

  return (
    <Section
      id='vip'
      title={copy.name || t('VIP')}
      description={
        copy.description ||
        t('VIP lowers the price of the models below when you pay from balance.')
      }
      actions={
        periods.length > 0 && (
          <Button variant='outline' onClick={() => props.onBuy(periods[0])}>
            {vip.active ? t('Extend VIP') : t('Get VIP')}
          </Button>
        )
      }
    >
      <div className='flex flex-wrap items-center gap-x-9 gap-y-3 text-sm'>
        <StatusBadge
          variant={vip.active ? 'success' : 'neutral'}
          label={
            vip.active
              ? t('Active until {{date}}', {
                  date: formatDate(vip.end_time, locale),
                })
              : t('Not active')
          }
          copyable={false}
        />
        {periods.map((period) => (
          <span key={period} className='tabular-nums'>
            {formatBillingCurrencyFromUSD(
              vip.period_prices[period]?.price ?? 0,
              { locale }
            )}{' '}
            <span className='text-muted-foreground text-xs'>
              {t(PLAN_PERIOD_UNIT_KEYS[period])}
            </span>
          </span>
        ))}
      </div>
      {discounts.length > 0 && <VipDiscountTable discounts={discounts} />}
    </Section>
  )
}

function VipDiscountTable(props: { discounts: VipDiscount[] }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const { models } = usePricingData()
  const pricing = new Map(models.map((model) => [model.model_name, model]))
  const rows = props.discounts.map((discount) => ({
    ...discount,
    prices: getVipModelPrices(pricing.get(discount.model), discount.ratio),
  }))
  type Row = (typeof rows)[number]

  const columns: ResponsiveColumn<Row>[] = [
    {
      id: 'model',
      header: t('Model'),
      cell: (row) => <span className='break-all'>{row.model}</span>,
    },
    {
      id: 'discount',
      header: t('Discount'),
      numeric: true,
      cell: (row) =>
        t('{{percent}} off', {
          percent: new Intl.NumberFormat(locale, {
            style: 'percent',
            maximumFractionDigits: 1,
          }).format(1 - row.ratio),
        }),
    },
    {
      id: 'price',
      header: t('Price with VIP'),
      numeric: true,
      cell: (row) => {
        if (!row.prices) return '–'
        if (row.prices.kind === 'request') {
          return (
            <VipPrice
              price={row.prices.price}
              regular={row.prices.regular}
              unit={t('per request')}
            />
          )
        }
        return (
          <span className='flex flex-col items-end gap-0.5'>
            <VipPrice
              price={row.prices.input}
              regular={row.prices.regularInput}
              unit={t('per 1M input tokens')}
            />
            <VipPrice
              price={row.prices.output}
              regular={row.prices.regularOutput}
              unit={t('per 1M output tokens')}
            />
          </span>
        )
      },
    },
  ]

  return (
    <ResponsiveTable
      columns={columns}
      data={rows}
      getRowKey={(row) => row.model}
    />
  )
}

function VipPrice(props: { price: string; regular: string; unit: string }) {
  return (
    <span className='whitespace-normal'>
      <span className='text-warning'>{props.price}</span>{' '}
      <s className='text-muted-foreground'>{props.regular}</s>{' '}
      <span className='text-muted-foreground text-xs'>{props.unit}</span>
    </span>
  )
}
