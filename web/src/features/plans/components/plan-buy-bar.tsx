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

import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { cn } from '@/lib/utils'

import type { PlanChoice } from '../lib/choice'
import { localizedField } from '../lib/localized'
import { PLAN_PERIOD_UNIT_KEYS } from '../lib/pricing'
import type { PublicPlan } from '../types'
import { PlanOrderButton } from './plan-order'
import { PlanListPrice, PlanMonthQuota } from './plan-quota-deal'
import { PlanSegments } from './plan-segments'

/** The chosen plan, its price and the way to pay, while the cards are away. */
export function PlanBuyBar(props: {
  plans: PublicPlan[]
  choice: PlanChoice
  onPlanChange: (planId: number) => void
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const { choice } = props
  const { plan } = choice.item

  return (
    <div
      role='region'
      aria-label={t('Your choice')}
      className={cn(
        'bg-raised border-line-strong animate-in fade-in slide-in-from-bottom-4 z-40 border-t duration-200 motion-reduce:animate-none',
        props.className
      )}
    >
      <div className='mx-auto flex max-w-7xl items-center justify-between gap-x-6 px-4 py-3 md:px-9'>
        {props.plans.length > 1 && (
          <PlanSegments
            className='min-w-0'
            label={t('Plan')}
            value={String(plan.id)}
            options={props.plans.map((item) => ({
              value: String(item.plan.id),
              label: localizedField(item.plan, 'title', language),
            }))}
            onChange={(value) => props.onPlanChange(Number(value))}
          />
        )}
        <div className='me-auto flex flex-wrap items-baseline gap-x-3.5'>
          <p className='text-2xl font-semibold tabular-nums'>
            {choice.price === null
              ? '–'
              : formatBillingCurrencyFromUSD(choice.price, {
                  locale: toIntlLocale(language),
                })}
            <span className='ms-1.5 text-sm font-normal'>
              {t(PLAN_PERIOD_UNIT_KEYS[choice.period])}
            </span>
          </p>
          <PlanListPrice plan={plan} period={choice.period} bare />
          <PlanMonthQuota
            plan={plan}
            period={choice.period}
            className='max-lg:hidden'
          />
        </div>
        <PlanOrderButton choice={choice} className='shrink-0 px-7' />
      </div>
    </div>
  )
}
