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
import { VChart } from '@visactor/react-vchart'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticDataTable } from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { useThemeColor } from '@/lib/theme-color'
import { scaleToRootFont } from '@/lib/type-scale'
import { useChartTheme } from '@/lib/use-chart-theme'
import { VCHART_OPTION } from '@/lib/vchart'

type ChartColor = 1 | 2 | 3 | 4 | 5

export type TrendSeries<Key extends string> = {
  key: Key
  name: string
  /** Slot of the theme's chart palette; stays with the series, whatever is shown. */
  color: ChartColor
  /** Draw below the baseline, for example people who left. */
  below?: boolean
}

type TrendChartProps<Key extends string> = {
  /** One row per day (or per category); `label` is the axis text. */
  rows: ({ label: string } & Record<Key, number>)[]
  series: TrendSeries<Key>[]
  type: 'line' | 'area' | 'bar'
  /** Put the series on top of each other. */
  stacked?: boolean
  formatValue: (value: number) => string
  /** A dashed line across the plot, for example an even daily share. */
  reference?: { value: number; label: string }
  labelHeader: string
  'aria-label': string
}

type Datum = { label: string; name: string; value: number }

const FALLBACK_COLOR = '#c4c4c4'

/**
 * A chart over days with a legend, a crosshair tooltip and a table view, drawn
 * straight on the page background in the theme's chart colors.
 */
export function TrendChart<Key extends string>(props: TrendChartProps<Key>) {
  const { t } = useTranslation()
  const { resolvedTheme, themeReady } = useChartTheme()
  const [asTable, setAsTable] = useState(false)
  const palette = [
    useThemeColor('--chart-1'),
    useThemeColor('--chart-2'),
    useThemeColor('--chart-3'),
    useThemeColor('--chart-4'),
    useThemeColor('--chart-5'),
  ]
  const textColor = useThemeColor('--muted-foreground') ?? FALLBACK_COLOR
  const backgroundColor = useThemeColor('--background') ?? 'transparent'
  const gridColor = useThemeColor('--border') ?? FALLBACK_COLOR
  const paletteKey = palette.join('|')

  const { rows, series, type, stacked, reference, formatValue } = props
  const spec = useMemo(() => {
    const colors = paletteKey.split('|')
    const values: Datum[] = rows.flatMap((row) =>
      series.map((item) => ({
        label: row.label,
        name: item.name,
        value: item.below ? -Number(row[item.key]) : Number(row[item.key]),
      }))
    )
    // Series below the baseline are drawn negative but are not negative numbers.
    const below = new Set(
      series.filter((item) => item.below).map((item) => item.name)
    )
    const show = (datum?: Record<string, unknown>) => {
      const value = Number(datum?.value) || 0
      return formatValue(
        below.has(String(datum?.name)) ? Math.abs(value) : value
      )
    }
    const content = [
      {
        key: (datum?: Record<string, unknown>) => String(datum?.name ?? ''),
        value: show,
      },
    ]
    return {
      type,
      data: [{ id: 'trend', values }],
      xField: 'label',
      yField: 'value',
      seriesField: 'name',
      stack: stacked === true,
      color: {
        specified: Object.fromEntries(
          series.map((item) => [
            item.name,
            colors[item.color - 1] || FALLBACK_COLOR,
          ])
        ),
      },
      background: 'transparent',
      padding: { top: 12, right: 12, bottom: 4, left: 4 },
      legends: { visible: false },
      line: { style: { lineWidth: 2, lineCap: 'round', lineJoin: 'round' } },
      area: { style: { fillOpacity: 0.1 } },
      point: { visible: false },
      bar: {
        // A hairline of the background keeps stacked parts apart.
        style: stacked
          ? { stroke: backgroundColor, lineWidth: 1 }
          : { cornerRadius: [4, 4, 0, 0] },
      },
      barMaxWidth: 24,
      axes: [
        {
          orient: 'bottom',
          label: {
            style: { fill: textColor, fontSize: scaleToRootFont(14) },
            autoHide: true,
          },
          tick: { visible: false },
          domainLine: { visible: true, style: { stroke: gridColor } },
        },
        {
          orient: 'left',
          label: {
            formatMethod: (value: string | string[]) =>
              formatValue(
                below.size > 0 ? Math.abs(Number(value)) : Number(value)
              ),
            style: { fill: textColor, fontSize: scaleToRootFont(14) },
          },
          tick: { visible: false },
          grid: { visible: true, style: { lineDash: [], stroke: gridColor } },
        },
      ],
      tooltip: { mark: { content }, dimension: { content } },
      markLine: reference
        ? [
            {
              y: reference.value,
              autoRange: true,
              line: {
                style: { stroke: textColor, lineWidth: 1.5, lineDash: [6, 4] },
              },
              startSymbol: { visible: false },
              endSymbol: { visible: false },
              label: {
                visible: true,
                position: 'insideEndTop',
                text: `${reference.label} ${formatValue(reference.value)}`,
                style: { fill: textColor, fontSize: scaleToRootFont(14) },
                labelBackground: { visible: false },
              },
            },
          ]
        : undefined,
      animationAppear: { duration: 400 },
    }
  }, [
    backgroundColor,
    gridColor,
    paletteKey,
    formatValue,
    reference,
    rows,
    series,
    stacked,
    type,
    textColor,
  ])

  if (props.rows.length === 0) {
    return <p className='text-muted-foreground py-10 text-sm'>{t('No Data')}</p>
  }

  return (
    <figure aria-label={props['aria-label']} className='min-w-0 space-y-3'>
      <div className='flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <ul className='flex flex-wrap gap-x-4 gap-y-1 text-xs'>
          {props.series.length > 1
            ? props.series.map((series) => (
                <li key={series.key} className='flex items-center gap-1.5'>
                  <span
                    aria-hidden='true'
                    className='size-2 rounded-full'
                    style={{ background: `var(--chart-${series.color})` }}
                  />
                  {series.name}
                </li>
              ))
            : null}
        </ul>
        <Button
          type='button'
          variant='ghost'
          size='sm'
          onClick={() => setAsTable((current) => !current)}
        >
          {asTable ? t('View as chart') : t('View as table')}
        </Button>
      </div>
      {asTable ? (
        <div className='max-h-80 overflow-auto'>
          <StaticDataTable
            data={props.rows}
            getRowKey={(row) => row.label}
            columns={[
              {
                id: 'label',
                header: props.labelHeader,
                cell: (row) => row.label,
              },
              ...props.series.map((series) => ({
                id: series.key,
                header: series.name,
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: (row: (typeof props.rows)[number]) =>
                  props.formatValue(Number(row[series.key])),
              })),
            ]}
          />
        </div>
      ) : (
        <div className='h-60 sm:h-72'>
          {themeReady ? (
            <VChart
              key={`${resolvedTheme}-${paletteKey}`}
              spec={
                {
                  ...spec,
                  theme: resolvedTheme === 'dark' ? 'dark' : 'light',
                } as React.ComponentProps<typeof VChart>['spec']
              }
              option={VCHART_OPTION}
            />
          ) : null}
        </div>
      )}
    </figure>
  )
}
