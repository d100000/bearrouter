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
import { useTranslation } from 'react-i18next'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { formatQuotaAsMoney } from '@/features/plans'
import { cn } from '@/lib/utils'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDay } from '../lib/format'
import type { UsageDay } from '../types'

const SERIES = ['subscription_quota', 'wallet_quota'] as const

/** Spend per day, split by what paid for it. */
export default function UsageChart(props: {
  days: UsageDay[]
  className?: string
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const config = {
    subscription_quota: {
      label: t('Subscription quota'),
      color: 'var(--chart-1)',
    },
    wallet_quota: { label: t('Balance'), color: 'var(--chart-2)' },
  } satisfies ChartConfig

  return (
    <ChartContainer
      config={config}
      className={cn('aspect-auto h-60 w-full', props.className)}
      role='img'
      aria-label={t('Usage by day')}
    >
      <BarChart data={props.days} margin={{ left: 0, right: 0, top: 6 }}>
        <CartesianGrid vertical={false} stroke='var(--color-line)' />
        <XAxis
          dataKey='day'
          tickLine={false}
          axisLine={false}
          tickMargin={12}
          minTickGap={36}
          tickFormatter={(day: string) => formatDay(day, locale)}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width='auto'
          tickCount={4}
          tickFormatter={(quota: number) =>
            formatQuotaAsMoney(quota, { locale })
          }
        />
        <ChartTooltip
          cursor={{ fill: 'var(--color-hover)' }}
          content={
            <ChartTooltipContent
              labelFormatter={(label) => formatDay(String(label), locale)}
              formatter={(value, name) => (
                <div className='flex w-full items-center justify-between gap-6'>
                  <span className='text-muted-foreground flex items-center gap-1.5'>
                    <span
                      aria-hidden='true'
                      className='size-1.5 rounded-full'
                      style={{ backgroundColor: `var(--color-${name})` }}
                    />
                    {config[name as keyof typeof config]?.label}
                  </span>
                  <span className='tabular-nums'>
                    {formatQuotaAsMoney(Number(value), { locale })}
                  </span>
                </div>
              )}
            />
          }
        />
        <ChartLegend content={<ChartLegendContent />} />
        {SERIES.map((key) => (
          <Bar
            key={key}
            dataKey={key}
            stackId='spend'
            fill={`var(--color-${key})`}
            stroke='var(--background)'
            strokeWidth={1}
            maxBarSize={18}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ChartContainer>
  )
}
