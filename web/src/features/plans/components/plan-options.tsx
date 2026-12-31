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

import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { cn } from '@/lib/utils'

import type { PlanChoice } from '../lib/choice'
import { pickLocalized } from '../lib/localized'
import { PLAN_PERIOD_UNIT_KEYS } from '../lib/pricing'
import { getPlanToneClass } from '../lib/tone'
import { PlanPattern } from './plan-pattern'
import {
  PlanListPrice,
  PlanMonthQuota,
  PlanQuotaMultiple,
} from './plan-quota-deal'

/** The plans as one line each on a phone, so that all of them are in view. */
export function PlanOptions(props: {
  /** One per plan, for the same billing period. */
  choices: PlanChoice[]
  value: number
  currentPlanId?: number
  onChange: (planId: number) => void
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { choices } = props
  const plans = choices.map((choice) => choice.item.plan)

  return (
    <RadioGroup
      aria-label={t('Plan')}
      value={String(props.value)}
      onValueChange={(value) => props.onChange(Number(value))}
      className='gap-3'
    >
      {choices.map((choice, index) => {
        const { plan } = choice.item
        const copy = pickLocalized(plan, ['title', 'subtitle'], language)
        let mark = ''
        if (plan.id === props.currentPlanId) mark = t('Current plan')
        else if (plan.recommended) mark = t('Recommended')
        return (
          <Label
            key={plan.id}
            className={cn(
              'plan-ground has-data-checked:border-foreground has-data-checked:ring-foreground relative flex items-center gap-3 overflow-hidden rounded-xl px-5 py-3 has-data-checked:ring-1',
              getPlanToneClass(index, choices.length)
            )}
          >
            <PlanPattern
              seed={plan.id * 131}
              count={26}
              className='opacity-35'
            />
            <RadioGroupItem
              value={String(plan.id)}
              // It must not take a place in the row.
              className='sr-only absolute'
            />
            <span className='relative flex min-w-0 flex-1 flex-col gap-1'>
              <span className='flex flex-wrap items-baseline gap-x-2.5'>
                <span className='type-heading-xs min-w-0 break-words'>
                  {copy.title}
                </span>
                {mark && (
                  <span className='text-warning text-xs font-semibold'>
                    {mark}
                  </span>
                )}
              </span>
              {copy.subtitle && (
                <span className='text-xs font-normal'>{copy.subtitle}</span>
              )}
              <PlanMonthQuota
                plan={plan}
                period={choice.period}
                className='text-xs'
              />
              <PlanQuotaMultiple
                plan={plan}
                plans={plans}
                className='text-xs tabular-nums'
              />
            </span>
            <span className='relative flex shrink-0 flex-col items-end'>
              <PlanListPrice
                plan={plan}
                period={choice.period}
                className='text-sm font-normal'
                bare
              />
              <span className='type-figure'>
                {choice.price === null
                  ? '–'
                  : formatBillingCurrencyFromUSD(choice.price, { locale })}
              </span>
              <span className='text-xs font-normal'>
                {t(PLAN_PERIOD_UNIT_KEYS[choice.period])}
              </span>
            </span>
          </Label>
        )
      })}
    </RadioGroup>
  )
}
