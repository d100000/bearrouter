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
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

import {
  usePlanEstimates,
  type PlanModelRow,
} from '../hooks/use-plan-estimates'
import type { PublicPlan } from '../types'
import { ModelEstimates, ModelName } from './plan-model-estimates'

/** Names shown before "show all". */
const COLLAPSED_NAMES = 8

/**
 * The models of a plan, each with what the monthly quota is good for. Without
 * a single number it is a plain list of names.
 */
export function PlanModels(props: {
  item: PublicPlan
  /** Leave the numbers and their explanation out. */
  namesOnly?: boolean
  /** Shares a line with the search where there is one. */
  heading?: ReactNode
}) {
  const rows = usePlanEstimates(props.item)
  const hasEstimates =
    !props.namesOnly && rows.some((row) => row.codingTasks !== null)

  if (hasEstimates) {
    return <ModelEstimates rows={rows} heading={props.heading} />
  }
  return (
    <div className='flex flex-col gap-4.5'>
      {props.heading}
      <ModelNames rows={rows} />
    </div>
  )
}

function ModelNames(props: { rows: PlanModelRow[] }) {
  const { t } = useTranslation()
  const [showAll, setShowAll] = useState(false)
  const visible = showAll ? props.rows : props.rows.slice(0, COLLAPSED_NAMES)

  return (
    <div className='flex flex-col items-start gap-3'>
      <ul className='flex flex-col gap-2.5 text-sm'>
        {visible.map((row) => (
          <li key={row.name}>
            <ModelName row={row} />
          </li>
        ))}
      </ul>
      {props.rows.length > COLLAPSED_NAMES && (
        <Button
          variant='outline'
          size='sm'
          onClick={() => setShowAll(!showAll)}
        >
          {showAll
            ? t('Show fewer')
            : t('Show all {{count}} models', { count: props.rows.length })}
        </Button>
      )}
    </div>
  )
}
