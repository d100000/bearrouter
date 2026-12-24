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

import { Button } from '@/components/ui/button'

import { getPlanPrice } from '../lib/pricing'
import type { PlanSelection } from '../lib/selection'
import type { Plan } from '../types'

/** The button of one plan, or the reason why there is none. */
export function PlanAction(props: {
  plan: Plan
  planTitle: string
  selection: PlanSelection
  currentPlanId?: number
  currentRank?: number
  label?: string
  onSelect: (plan: Plan, period: PlanSelection['period']) => void
}) {
  const { t } = useTranslation()
  const { plan, selection } = props

  if (!selection.selectable.has(plan.id)) {
    if (getPlanPrice(plan, selection.period) === null) return null
    return (
      <p className='text-muted-foreground text-xs'>
        {t('Downgrades are not supported')}
      </p>
    )
  }

  let label = props.label ?? t('Choose plan')
  if (!props.label && plan.id === props.currentPlanId) label = t('Renew')
  else if (!props.label && props.currentRank !== undefined) label = t('Upgrade')
  const primary = plan.id === selection.primaryId

  return (
    <Button
      size='lg'
      variant={primary ? 'default' : 'outline'}
      aria-label={`${label} ${props.planTitle}`}
      onClick={() => props.onSelect(plan, selection.period)}
    >
      {label}
    </Button>
  )
}
