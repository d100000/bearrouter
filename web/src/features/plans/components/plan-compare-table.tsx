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

import { cn } from '@/lib/utils'

import { usePlanRows } from '../hooks/use-plan-rows'
import { pickLocalized } from '../lib/localized'
import { resolvePlanSelection } from '../lib/selection'
import { PlanAction } from './plan-action'
import type { PlanCardsProps } from './plan-cards'
import { PlanHeading } from './plan-heading'
import { PlanPeriodSwitch } from './plan-period-switch'
import { PlanPriceDisplay } from './plan-price'

type PlanCompareTableProps = Pick<
  PlanCardsProps,
  'plans' | 'currentPlanId' | 'currentRank' | 'className'
> &
  Required<Pick<PlanCardsProps, 'period' | 'onPeriodChange' | 'onSelect'>>

const cellClassName = 'border-t px-4 py-4 align-top first:ps-0 last:pe-0'
const headCellClassName = 'px-4 pb-3 text-start align-top font-normal last:pe-0'
const rowHeaderClassName = cn(
  cellClassName,
  'bg-background text-muted-foreground sticky start-0 z-10 w-44 text-start font-normal'
)

/** Plans compared line by line: one column each, a hairline between rows. */
export function PlanCompareTable(props: PlanCompareTableProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const [modelsOpen, setModelsOpen] = useState(false)
  const modelRowsId = useId()
  const rows = usePlanRows()
  const plans = props.plans.map((item) => item.plan)
  const selection = resolvePlanSelection({
    plans,
    period: props.period,
    currentPlanId: props.currentPlanId,
    currentRank: props.currentRank,
  })
  const columns = props.plans.map((item) => ({
    item,
    copy: pickLocalized(
      item.plan,
      ['title', 'subtitle', 'description'],
      language
    ),
    models: new Set(item.models),
  }))
  const models = [...new Set(props.plans.flatMap((item) => item.models))].sort(
    (a, b) => a.localeCompare(b)
  )
  const hasDescription = columns.some((column) => column.copy.description)

  return (
    <div className={cn('flex flex-col gap-9', props.className)}>
      {selection.periods.length > 1 && (
        <PlanPeriodSwitch
          plans={plans}
          periods={selection.periods}
          value={selection.period}
          onChange={props.onPeriodChange}
        />
      )}
      <div className='overflow-x-auto'>
        <table
          className='w-full table-fixed border-separate border-spacing-0 text-sm'
          style={{ minWidth: `${11 + columns.length * 13}rem` }}
        >
          <caption className='sr-only'>{t('Subscription plans')}</caption>
          <thead>
            <tr>
              <td className='w-44' />
              {columns.map(({ item, copy }) => (
                <th
                  key={item.plan.id}
                  scope='col'
                  className={headCellClassName}
                >
                  <PlanHeading
                    plan={item.plan}
                    title={copy.title}
                    isCurrent={item.plan.id === props.currentPlanId}
                  />
                  {copy.subtitle && (
                    <p className='text-silver-mist mt-1 text-sm'>
                      {copy.subtitle}
                    </p>
                  )}
                </th>
              ))}
            </tr>
            <tr>
              <td />
              {columns.map(({ item }) => (
                <td key={item.plan.id} className={headCellClassName}>
                  <PlanPriceDisplay
                    plan={item.plan}
                    period={selection.period}
                  />
                </td>
              ))}
            </tr>
            <tr>
              <td />
              {columns.map(({ item, copy }) => (
                <td
                  key={item.plan.id}
                  className={cn(headCellClassName, 'pt-3 pb-9')}
                >
                  <PlanAction
                    plan={item.plan}
                    planTitle={copy.title}
                    selection={selection}
                    currentPlanId={props.currentPlanId}
                    currentRank={props.currentRank}
                    onSelect={props.onSelect}
                  />
                </td>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope='row' className={rowHeaderClassName}>
                  {row.key === 'models' ? (
                    <button
                      type='button'
                      aria-expanded={modelsOpen}
                      aria-controls={modelRowsId}
                      onClick={() => setModelsOpen((open) => !open)}
                      className='hover:text-foreground inline-flex items-center gap-1.5 text-start transition-colors'
                    >
                      {row.label}
                      <ChevronDown
                        aria-hidden='true'
                        className={cn(
                          'size-4 shrink-0 transition-transform',
                          modelsOpen && 'rotate-180'
                        )}
                      />
                    </button>
                  ) : (
                    row.label
                  )}
                </th>
                {columns.map(({ item }) => (
                  <td
                    key={item.plan.id}
                    className={cn(cellClassName, 'tabular-nums')}
                  >
                    {row.getValue(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          <tbody id={modelRowsId} hidden={!modelsOpen}>
            {models.map((model) => (
              <tr key={model} className='text-sm'>
                <th
                  scope='row'
                  className={cn(rowHeaderClassName, 'py-3 break-words')}
                >
                  {model}
                </th>
                {columns.map(({ item, models: included }) => (
                  <td key={item.plan.id} className={cn(cellClassName, 'py-3')}>
                    {included.has(model) ? (
                      <span className='inline-flex items-center gap-1.5'>
                        <span
                          aria-hidden='true'
                          className='bg-primary size-1.5 rounded-full'
                        />
                        {t('Included')}
                      </span>
                    ) : (
                      <span className='text-muted-foreground'>
                        <span aria-hidden='true'>—</span>
                        <span className='sr-only'>{t('Not in this plan')}</span>
                      </span>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
          {hasDescription && (
            <tbody>
              <tr>
                <th scope='row' className={rowHeaderClassName}>
                  {t('Details')}
                </th>
                {columns.map(({ item, copy }) => (
                  <td
                    key={item.plan.id}
                    className={cn(
                      cellClassName,
                      'text-silver-mist text-sm whitespace-pre-line'
                    )}
                  >
                    {copy.description}
                  </td>
                ))}
              </tr>
            </tbody>
          )}
        </table>
      </div>
    </div>
  )
}
