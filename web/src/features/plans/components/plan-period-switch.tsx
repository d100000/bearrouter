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

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { getPeriodSavingPercent, PLAN_PERIOD_LABEL_KEYS } from '../lib/pricing'
import type { Plan, PlanPeriod } from '../types'
import { PlanSegments } from './plan-segments'

/** The month / quarter / year text switch, with the best saving per period. */
export function PlanPeriodSwitch(props: {
  plans: readonly Plan[]
  periods: readonly PlanPeriod[]
  value: PlanPeriod
  onChange: (period: PlanPeriod) => void
  /** Drawn as one pill, for use beside a price. */
  pill?: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const options = props.periods.map((period) => {
    const saving = Math.max(
      0,
      ...props.plans.map((plan) => getPeriodSavingPercent(plan, period))
    )
    const noteKey =
      props.plans.length === 1 ? 'Save {{percent}}%' : 'Up to {{percent}}% off'
    return {
      value: period,
      label: t(PLAN_PERIOD_LABEL_KEYS[period]),
      note: saving > 0 ? t(noteKey, { percent: saving }) : undefined,
    }
  })

  if (props.pill) {
    return (
      <PlanSegments
        className={props.className}
        label={t('Billing period')}
        value={props.value}
        options={options}
        onChange={(value) => props.onChange(value as PlanPeriod)}
      />
    )
  }
  return (
    <Tabs
      className={props.className}
      value={props.value}
      onValueChange={(value) => props.onChange(value as PlanPeriod)}
    >
      <TabsList variant='line' aria-label={t('Billing period')}>
        {options.map((option) => (
          <TabsTrigger key={option.value} value={option.value}>
            {option.label}
            {option.note && (
              <span className='text-warning text-xs tabular-nums'>
                {option.note}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
