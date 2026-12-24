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

/** The month / quarter / year text switch, with the best saving per period. */
export function PlanPeriodSwitch(props: {
  plans: readonly Plan[]
  periods: readonly PlanPeriod[]
  value: PlanPeriod
  onChange: (period: PlanPeriod) => void
}) {
  const { t } = useTranslation()

  return (
    <Tabs
      value={props.value}
      onValueChange={(value) => props.onChange(value as PlanPeriod)}
    >
      <TabsList variant='line' aria-label={t('Billing period')}>
        {props.periods.map((period) => {
          const saving = Math.max(
            0,
            ...props.plans.map((plan) => getPeriodSavingPercent(plan, period))
          )
          return (
            <TabsTrigger key={period} value={period}>
              {t(PLAN_PERIOD_LABEL_KEYS[period])}
              {saving > 0 && (
                <span className='text-warning text-xs tabular-nums'>
                  {t('Up to {{percent}}% off', { percent: saving })}
                </span>
              )}
            </TabsTrigger>
          )
        })}
      </TabsList>
    </Tabs>
  )
}
