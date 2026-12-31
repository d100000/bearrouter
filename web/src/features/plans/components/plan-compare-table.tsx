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
import { ChevronDown } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { SAMPLE_MODELS, usePlanEstimator } from '../hooks/use-plan-estimates'
import { usePlanRows } from '../hooks/use-plan-rows'
import type { PlanChoice } from '../lib/choice'
import { pickLocalized } from '../lib/localized'
import { getAllModels, haveSameModels } from '../lib/models'
import { DotList } from './dot-list'
import { PlanHeading } from './plan-heading'
import { PlanOrderButton } from './plan-order'
import { PlanPriceDisplay } from './plan-price'

/** More models than this stay folded away until someone asks for them. */
const OPEN_MODEL_LIMIT = 12
const QUOTA_ROWS = ['5h', 'week', 'month']
const RATE_ROWS = ['concurrency', 'rpm']

const cellClassName = 'border-t px-4 py-4 align-top'
const rowHeaderClassName = cn(
  cellClassName,
  'bg-background sticky start-0 z-10 w-44 ps-0 text-start font-normal'
)

type Row = { key: string; label: string; values: string[] }

/** Where the plans differ, group by group, and once what they share. */
export function PlanCompareTable(props: {
  /** One per plan, for the same billing period. */
  choices: PlanChoice[]
  /** The chosen plan, whose column is lit. */
  value: number
  currentPlanId?: number
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const modelRowsId = useId()
  const planRows = usePlanRows()
  const estimate = usePlanEstimator()
  const items = props.choices.map((choice) => choice.item)
  const columns = props.choices.map((choice) => ({
    choice,
    id: choice.item.plan.id,
    copy: pickLocalized(
      choice.item.plan,
      ['title', 'subtitle', 'description'],
      language
    ),
    litClassName: choice.item.plan.id === props.value && 'bg-hover',
  }))
  const allModels = getAllModels(items)
  const sameModels = haveSameModels(items)
  const [modelsOpen, setModelsOpen] = useState(
    allModels.length <= OPEN_MODEL_LIMIT
  )
  const hasDescription = columns.some((column) => column.copy.description)

  const stated: Row[] = planRows.map((row) => ({
    key: row.key,
    label: row.label,
    values: items.map((item) => row.getValue(item)),
  }))
  const differs = (row: Row) =>
    items.length === 1 || new Set(row.values).size > 1
  const pick = (keys: string[]) =>
    stated.filter((row) => keys.includes(row.key) && differs(row))

  // The same models for every plan, or the columns could not be compared.
  const estimates = items.map(
    (item) =>
      new Map(
        estimate({ plan: item.plan, models: allModels }).map((row) => [
          row.name,
          row.codingTasks,
        ])
      )
  )
  const taskRows: Row[] = [...(estimates[0]?.keys() ?? [])]
    .filter((name) => estimates.some((counts) => counts.get(name) != null))
    .slice(0, SAMPLE_MODELS)
    .map((name) => ({
      key: name,
      label: name,
      values: items.map((item, index) => {
        const count = estimates[index].get(name)
        return item.models.includes(name) && count != null
          ? formatNumber(count, locale)
          : '–'
      }),
    }))
  const groups = [
    { title: t('Quota'), rows: pick(QUOTA_ROWS) },
    {
      title: t('Coding tasks a month on one model alone, roughly'),
      rows: taskRows,
    },
    { title: t('Rate limits'), rows: pick(RATE_ROWS) },
  ].filter((group) => group.rows.length > 0)

  const shared = [
    ...stated
      .filter((row) => row.key !== 'models' && !differs(row))
      .map((row) => `${row.label}: ${row.values[0]}`),
    ...(sameModels
      ? [
          t('All {{models}} models included', {
            models: formatNumber(allModels.length, locale),
          }),
        ]
      : []),
    t('Ends by itself, no automatic charges'),
    t('Your balance can take over when the quota runs out'),
    t('Upgrade at any time for the difference'),
    t('No refunds or downgrades'),
  ]

  return (
    <div className='overflow-x-auto'>
      <table
        className='w-full table-fixed border-separate border-spacing-0 text-sm'
        style={{ minWidth: `${11 + columns.length * 13}rem` }}
      >
        <caption className='sr-only'>{t('Subscription plans')}</caption>
        <thead>
          <tr>
            <td className='w-44' />
            {columns.map((column) => (
              <th
                key={column.id}
                scope='col'
                className={cn(
                  'rounded-t-lg px-4 pt-4 pb-3 text-start align-top font-normal',
                  column.litClassName
                )}
              >
                <PlanHeading
                  plan={column.choice.item.plan}
                  title={column.copy.title}
                  isCurrent={column.id === props.currentPlanId}
                />
                {column.copy.subtitle && (
                  <p className='mt-1 text-sm'>{column.copy.subtitle}</p>
                )}
              </th>
            ))}
          </tr>
          <tr>
            <td />
            {columns.map((column) => (
              <td
                key={column.id}
                className={cn('px-4 pb-6 align-top', column.litClassName)}
              >
                <PlanPriceDisplay
                  plan={column.choice.item.plan}
                  period={column.choice.period}
                />
                <div className='mt-4.5'>
                  <PlanOrderButton
                    choice={column.choice}
                    variant='outline'
                    className='min-h-10 py-1.5'
                  />
                </div>
              </td>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group.title}>
            <GroupTitle columns={columns.length}>{group.title}</GroupTitle>
            {group.rows.map((row) => (
              <tr key={row.key}>
                <th
                  scope='row'
                  className={cn(rowHeaderClassName, '[overflow-wrap:anywhere]')}
                >
                  {row.label}
                </th>
                {columns.map((column, index) => (
                  <td
                    key={column.id}
                    className={cn(
                      cellClassName,
                      'text-base tabular-nums',
                      column.litClassName
                    )}
                  >
                    {row.values[index]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        ))}
        {!sameModels && (
          <>
            <tbody>
              <GroupTitle columns={columns.length}>{t('Models')}</GroupTitle>
              <tr>
                <th scope='row' className={rowHeaderClassName}>
                  <button
                    type='button'
                    aria-expanded={modelsOpen}
                    aria-controls={modelRowsId}
                    onClick={() => setModelsOpen((open) => !open)}
                    className='inline-flex items-center gap-1.5 text-start'
                  >
                    {t('Models included')}
                    <ChevronDown
                      aria-hidden='true'
                      className={cn(
                        'size-4 shrink-0 transition-transform',
                        modelsOpen && 'rotate-180'
                      )}
                    />
                  </button>
                </th>
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      cellClassName,
                      'text-base tabular-nums',
                      column.litClassName
                    )}
                  >
                    {formatNumber(column.choice.item.model_count, locale)}
                  </td>
                ))}
              </tr>
            </tbody>
            <tbody id={modelRowsId} hidden={!modelsOpen}>
              {[...allModels]
                .sort((a, b) => a.localeCompare(b))
                .map((model) => (
                  <tr key={model}>
                    <th
                      scope='row'
                      className={cn(rowHeaderClassName, 'py-3 break-words')}
                    >
                      {model}
                    </th>
                    {columns.map((column) => (
                      <td
                        key={column.id}
                        className={cn(
                          cellClassName,
                          'py-3',
                          column.litClassName
                        )}
                      >
                        {column.choice.item.models.includes(model) ? (
                          <span className='inline-flex items-center gap-1.5'>
                            <span
                              aria-hidden='true'
                              className='bg-primary size-1.5 rounded-full'
                            />
                            {t('Included')}
                          </span>
                        ) : (
                          <>
                            <span aria-hidden='true'>—</span>
                            <span className='sr-only'>
                              {t('Not in this plan')}
                            </span>
                          </>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </>
        )}
        {hasDescription && (
          <tbody>
            <tr>
              <th scope='row' className={rowHeaderClassName}>
                {t('Details')}
              </th>
              {columns.map((column) => (
                <td
                  key={column.id}
                  className={cn(
                    cellClassName,
                    'text-sm whitespace-pre-line',
                    column.litClassName
                  )}
                >
                  {column.copy.description}
                </td>
              ))}
            </tr>
          </tbody>
        )}
        <tbody>
          <GroupTitle columns={columns.length}>
            {t('The same in every plan')}
          </GroupTitle>
          <tr>
            <td colSpan={columns.length + 1} className='border-t py-4'>
              <DotList items={shared} />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function GroupTitle(props: { columns: number; children: string }) {
  return (
    <tr>
      <th
        scope='colgroup'
        colSpan={props.columns + 1}
        className='type-eyebrow text-primary pt-7.5 pb-3 text-start'
      >
        {props.children}
      </th>
    </tr>
  )
}
