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
import { ArrowDown, ArrowUp, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from '@/components/ui/input-group'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'

import type { PlanModelRow } from '../hooks/use-plan-estimates'

/** Models of the first view; a plan with no more has nothing to browse. */
const POPULAR_MODELS = 6
/** Rows of any view before "show all". */
const VISIBLE_MODELS = 10

const POPULAR = 'popular'
const ALL = 'all'
const OTHER = 'other'

type Estimate = 'questions' | 'codingTasks'

/**
 * The most used models first; the others by maker, by name or all at once.
 * A search looks through all of them, whatever view was open.
 */
export function ModelEstimates(props: {
  rows: PlanModelRow[]
  heading?: ReactNode
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [view, setView] = useState(POPULAR)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<{ by: Estimate; descending: boolean }>()
  const [showAll, setShowAll] = useState(false)
  const { rows } = props
  const canBrowse = rows.length > POPULAR_MODELS

  // Makers in the order of their best placed model.
  const vendorCounts = new Map<string, number>()
  for (const row of rows) {
    if (row.vendor) {
      vendorCounts.set(row.vendor, (vendorCounts.get(row.vendor) ?? 0) + 1)
    }
  }
  const unnamed = rows.length - rows.filter((row) => row.vendor).length
  const views = [
    { value: POPULAR, label: t('Popular'), count: 0 },
    { value: ALL, label: t('All'), count: rows.length },
    ...[...vendorCounts].map(([vendor, count]) => ({
      value: `vendor:${vendor}`,
      label: vendor,
      count,
    })),
  ]
  if (vendorCounts.size > 0 && unnamed > 0) {
    views.push({ value: OTHER, label: t('Other'), count: unnamed })
  }
  // A plan chosen later may lack the maker that was open.
  const current = views.some((item) => item.value === view) ? view : POPULAR

  const needle = query.trim().toLowerCase()
  let matches = rows
  if (needle) {
    matches = rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.vendor?.toLowerCase().includes(needle)
    )
  } else if (canBrowse && current === POPULAR) {
    matches = rows.slice(0, POPULAR_MODELS)
  } else if (canBrowse && current === OTHER) {
    matches = rows.filter((row) => !row.vendor)
  } else if (canBrowse && current !== ALL) {
    matches = rows.filter((row) => `vendor:${row.vendor}` === current)
  }
  if (sort) {
    // A model without a number has the least to show for itself.
    matches = [...matches].sort((a, b) => {
      const difference = (a[sort.by] ?? -1) - (b[sort.by] ?? -1)
      return sort.descending ? -difference : difference
    })
  }
  const visible = showAll ? matches : matches.slice(0, VISIBLE_MODELS)

  const columns: { by: Estimate; label: string }[] = [
    { by: 'questions', label: t('Questions') },
    { by: 'codingTasks', label: t('Coding tasks') },
  ]
  const formatCount = (count: number | null) =>
    count === null ? '–' : formatNumber(count, locale)

  return (
    <div className='flex min-w-0 flex-col items-start gap-3'>
      {(props.heading || canBrowse) && (
        <div className='mb-3 flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
          {props.heading}
          {canBrowse && (
            <InputGroup className='h-9 sm:-my-1.5 sm:w-56'>
              <InputGroupAddon>
                <Search aria-hidden='true' />
              </InputGroupAddon>
              <InputGroupInput
                type='search'
                value={query}
                aria-label={t('Search models')}
                placeholder={t('Search models...')}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setShowAll(false)
                }}
              />
            </InputGroup>
          )}
        </div>
      )}
      {canBrowse && (
        <Tabs
          // No view is open while a search looks through all of them.
          value={needle ? null : current}
          onValueChange={(value) => {
            setView(String(value))
            setQuery('')
            setShowAll(false)
          }}
          className='w-full min-w-0'
        >
          <TabsList
            aria-label={t('Vendors')}
            className='no-scrollbar w-full overflow-x-auto group-data-horizontal/tabs:h-auto sm:flex-wrap sm:gap-y-0 sm:overflow-visible'
          >
            {views.map((item) => (
              <TabsTrigger key={item.value} value={item.value}>
                {item.label}
                {item.count > 0 && (
                  <span className='text-xs tabular-nums'>
                    {formatNumber(item.count, locale)}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {visible.length === 0 ? (
        <p className='w-full border-t py-6 text-sm'>
          {t('No matching models')}
        </p>
      ) : (
        <table className='w-full text-sm tabular-nums'>
          <caption className='sr-only'>
            {t('What the monthly quota is good for')}
          </caption>
          <thead>
            <tr className='text-xs'>
              <th scope='col' className='pb-2 text-start font-normal'>
                {t('Model')}
              </th>
              {columns.map((column) => {
                const sorted = sort?.by === column.by ? sort : undefined
                const Arrow = sorted?.descending === false ? ArrowUp : ArrowDown
                let direction: 'none' | 'ascending' | 'descending' = 'none'
                if (sorted) {
                  direction = sorted.descending ? 'descending' : 'ascending'
                }
                return (
                  <th
                    key={column.by}
                    scope='col'
                    aria-sort={direction}
                    className='ps-4 pb-2 text-end font-normal'
                  >
                    <Button
                      variant='ghost'
                      size='xs'
                      className='-me-2.5'
                      onClick={() => {
                        // Most first, then least first, then the site's order.
                        if (!sorted) {
                          setSort({ by: column.by, descending: true })
                        } else if (sorted.descending) {
                          setSort({ by: column.by, descending: false })
                        } else {
                          setSort(undefined)
                        }
                      }}
                    >
                      {column.label}
                      {sorted && <Arrow aria-hidden='true' />}
                    </Button>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.name}>
                <th
                  scope='row'
                  className='border-t py-2.5 text-start font-normal'
                >
                  <ModelName row={row} />
                </th>
                <td className='border-t py-2.5 ps-4 text-end'>
                  {formatCount(row.questions)}
                </td>
                <td className='border-t py-2.5 ps-4 text-end'>
                  {formatCount(row.codingTasks)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {matches.length > VISIBLE_MODELS && (
        <Button
          variant='outline'
          size='sm'
          onClick={() => setShowAll(!showAll)}
        >
          {showAll
            ? t('Show fewer')
            : t('Show all {{count}} models', { count: matches.length })}
        </Button>
      )}
      <p className='text-xs text-pretty'>
        {t(
          'Rough numbers: a whole month of quota spent on one model alone. A question counts as 1,000 tokens in and 500 out, a coding task as 200,000 in, 80% of them cached, and 8,000 out.'
        )}
      </p>
    </div>
  )
}

export function ModelName(props: { row: PlanModelRow }) {
  return (
    <span className='flex min-w-0 items-center gap-2.5'>
      {props.row.icon && (
        <span aria-hidden='true' className='shrink-0'>
          {props.row.icon}
        </span>
      )}
      <span className='min-w-0 [overflow-wrap:anywhere]'>{props.row.name}</span>
    </span>
  )
}
