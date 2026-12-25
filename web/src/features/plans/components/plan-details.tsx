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
import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import {
  usePlanEstimates,
  type PlanModelRow,
} from '../hooks/use-plan-estimates'
import { localizedField } from '../lib/localized'
import { formatQuotaAsMoney } from '../lib/pricing'
import type { Plan, PublicPlan } from '../types'

const COLLAPSED_MODELS = 8

/** The three rolling quotas of a plan side by side. */
export function PlanWindows(props: { plan: Plan; className?: string }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { plan } = props
  const windows = [
    { label: t('Every 5 hours'), quota: plan.window_5h_quota },
    { label: t('Every week'), quota: plan.window_week_quota },
    { label: t('Every month'), quota: plan.window_month_quota },
  ]

  return (
    <dl className={cn('flex justify-between gap-4', props.className)}>
      {windows.map((window) => (
        <div key={window.label} className='min-w-0'>
          <dt className='text-xs'>{window.label}</dt>
          <dd className='text-xl font-semibold tabular-nums'>
            {window.quota > 0
              ? formatQuotaAsMoney(window.quota, { locale })
              : t('Unlimited')}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** What the plan says about itself, and its limits. */
export function PlanPerks(props: { plan: Plan }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { plan } = props
  const perks = localizedField(plan, 'description', language)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (plan.max_concurrency > 0) {
    perks.push(
      t('{{limit}} requests at the same time', {
        limit: formatNumber(plan.max_concurrency, locale),
      })
    )
  }
  if (plan.rpm > 0) {
    perks.push(
      t('{{limit}} requests per minute', {
        limit: formatNumber(plan.rpm, locale),
      })
    )
  }

  return (
    <ul className='flex flex-col gap-2.5 text-sm'>
      {perks.map((perk) => (
        <li key={perk} className='flex items-start gap-3'>
          <Check aria-hidden='true' className='mt-1 size-4 shrink-0' />
          <span className='min-w-0 break-words'>{perk}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * The models of a plan, each with what the monthly quota is good for. Without
 * a single number it is a plain list of names.
 */
export function PlanModels(props: {
  item: PublicPlan
  /** Leave the numbers and their explanation out. */
  namesOnly?: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [showAll, setShowAll] = useState(false)
  const rows = usePlanEstimates(props.item)
  const visible = showAll ? rows : rows.slice(0, COLLAPSED_MODELS)
  const hasEstimates =
    !props.namesOnly && rows.some((row) => row.codingTasks !== null)
  const formatCount = (count: number | null) =>
    count === null ? '–' : formatNumber(count, locale)

  return (
    <div className='flex flex-col items-start gap-3'>
      {hasEstimates ? (
        <>
          <table className='w-full text-sm tabular-nums'>
            <caption className='sr-only'>
              {t('What the monthly quota is good for')}
            </caption>
            <thead>
              <tr className='text-xs'>
                <th scope='col' className='pb-2 text-start font-normal'>
                  {t('Model')}
                </th>
                <th scope='col' className='ps-4 pb-2 text-end font-normal'>
                  {t('Questions')}
                </th>
                <th scope='col' className='ps-4 pb-2 text-end font-normal'>
                  {t('Coding tasks')}
                </th>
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
          <p className='text-xs text-pretty'>
            {t(
              'Rough numbers: a whole month of quota spent on one model alone. A question counts as 1,000 tokens in and 500 out, a coding task as 200,000 in, 80% of them cached, and 8,000 out.'
            )}
          </p>
        </>
      ) : (
        <ul className='flex flex-col gap-2.5 text-sm'>
          {visible.map((row) => (
            <li key={row.name}>
              <ModelName row={row} />
            </li>
          ))}
        </ul>
      )}
      {rows.length > COLLAPSED_MODELS && (
        <Button
          variant='outline'
          size='sm'
          onClick={() => setShowAll(!showAll)}
        >
          {showAll
            ? t('Show fewer')
            : t('Show all {{count}} models', { count: rows.length })}
        </Button>
      )}
    </div>
  )
}

function ModelName(props: { row: PlanModelRow }) {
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
