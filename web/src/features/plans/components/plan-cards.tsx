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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { HolidayPile } from '@/features/holiday'
import { cn } from '@/lib/utils'

import { usePlanRows } from '../hooks/use-plan-rows'
import { pickLocalized } from '../lib/localized'
import { resolvePlanSelection } from '../lib/selection'
import type { Plan, PlanPeriod, PublicPlan } from '../types'
import { PlanAction } from './plan-action'
import { PlanHeading } from './plan-heading'
import { PlanPeriodSwitch } from './plan-period-switch'
import { PlanPriceDisplay } from './plan-price'

export type PlanCardsProps = {
  plans: PublicPlan[]
  /** The plan the user holds; it offers a renewal. */
  currentPlanId?: number
  /** Level of the held plan. Lower plans cannot be chosen: no downgrades. */
  currentRank?: number
  /** Controlled period. Left out, the switch keeps its own state. */
  period?: PlanPeriod
  onPeriodChange?: (period: PlanPeriod) => void
  /** Left out, the plans are shown without buttons. */
  onSelect?: (plan: Plan, period: PlanPeriod) => void
  actionLabel?: (plan: Plan) => string
  /**
   * Only the name, the price and one sentence of each plan, for use inside
   * another page: what a plan includes stays on the page of the plans.
   */
  compact?: boolean
  /** Puts each plan on a dark pane, for a page with a moving background. */
  backed?: boolean
  className?: string
}

/** Plans side by side, without boxes: type and whitespace separate them. */
export function PlanCards(props: PlanCardsProps) {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const [ownPeriod, setOwnPeriod] = useState<PlanPeriod>('month')
  const plans = props.plans.map((item) => item.plan)
  const selection = resolvePlanSelection({
    plans,
    period: props.period ?? ownPeriod,
    currentPlanId: props.currentPlanId,
    currentRank: props.currentRank,
  })
  const rows = usePlanRows()

  const handlePeriodChange = (next: PlanPeriod) => {
    setOwnPeriod(next)
    props.onPeriodChange?.(next)
  }

  return (
    <div
      data-slot='plan-cards'
      className={cn('flex flex-col gap-9', props.className)}
    >
      {selection.periods.length > 1 && (
        <PlanPeriodSwitch
          plans={plans}
          periods={selection.periods}
          value={selection.period}
          onChange={handlePeriodChange}
        />
      )}
      <div className='grid grid-cols-1 gap-x-12 gap-y-15 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]'>
        {props.plans.map((item) => {
          const { plan } = item
          const copy = pickLocalized(
            plan,
            ['title', 'subtitle', 'description'],
            language
          )
          const isCurrent = plan.id === props.currentPlanId
          return (
            <section
              key={plan.id}
              aria-label={copy.title}
              data-current={isCurrent || undefined}
              className={cn(
                'border-line-strong relative flex min-w-0 flex-col gap-6 border-t pt-6',
                props.backed && 'text-pane',
                plan.recommended && 'border-primary'
              )}
            >
              <HolidayPile kind='line' />
              <div className='flex flex-col gap-3'>
                <PlanHeading
                  plan={plan}
                  title={copy.title}
                  isCurrent={isCurrent}
                />
                {copy.subtitle && (
                  <p className='text-silver-mist text-sm'>{copy.subtitle}</p>
                )}
                <PlanPriceDisplay plan={plan} period={selection.period} />
              </div>

              {!props.compact && (
                <dl className='divide-line flex flex-col divide-y text-sm'>
                  {rows.map((row) => (
                    <div
                      key={row.key}
                      className='flex items-baseline justify-between gap-4 py-2.5'
                    >
                      <dt className='text-muted-foreground'>{row.label}</dt>
                      <dd className='text-end tabular-nums'>
                        {row.getValue(item)}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}

              {!props.compact && copy.description && (
                <p className='text-silver-mist text-sm whitespace-pre-line'>
                  {copy.description}
                </p>
              )}

              {props.onSelect && (
                <div className='mt-auto pt-1'>
                  <PlanAction
                    plan={plan}
                    planTitle={copy.title}
                    selection={selection}
                    currentPlanId={props.currentPlanId}
                    currentRank={props.currentRank}
                    label={props.actionLabel?.(plan)}
                    onSelect={props.onSelect}
                  />
                </div>
              )}
            </section>
          )
        })}
      </div>
    </div>
  )
}
