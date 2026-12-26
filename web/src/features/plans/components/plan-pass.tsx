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

import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useSystemConfig } from '@/hooks/use-system-config'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { localizedField } from '../lib/localized'
import { formatQuotaAsMoney, PLAN_PERIOD_LABEL_KEYS } from '../lib/pricing'
import type { Plan, PlanPeriod, PlanSummary, PublicPlan } from '../types'
import { PlanPattern } from './plan-pattern'
import { PlanQuotaDiscount } from './plan-quota-deal'

/** What a card shows: a plan on sale, or the terms someone has bought. */
export type PlanPassItem = {
  plan: PlanSummary &
    Pick<Plan, 'window_month_quota' | 'max_concurrency'> & {
      recommended?: boolean
      /** Left out for terms already bought: only an offer has a discount. */
      period_prices?: Plan['period_prices']
    }
  /** Left out when every model is included. */
  model_count?: number
}

/** The front of a plan card. */
export function PlanPassFace(props: {
  item: PlanPassItem
  period: PlanPeriod
  isCurrent?: boolean
}) {
  const { t, i18n } = useTranslation()
  const { systemName } = useSystemConfig()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { plan } = props.item
  let mark = ''
  if (props.isCurrent) mark = t('Current plan')
  else if (plan.recommended) mark = t('Recommended')
  const facts = [
    {
      label: t('Monthly quota'),
      value:
        plan.window_month_quota > 0
          ? formatQuotaAsMoney(plan.window_month_quota, { locale })
          : t('Unlimited'),
    },
    {
      label: t('Models included'),
      value:
        props.item.model_count === undefined
          ? t('All')
          : formatNumber(props.item.model_count, locale),
    },
    {
      label: t('Concurrent requests'),
      value:
        plan.max_concurrency > 0
          ? formatNumber(plan.max_concurrency, locale)
          : t('Unlimited'),
    },
  ]

  return (
    <div className='plan-pass-side plan-ground flex flex-col justify-between gap-3 p-4.5 sm:p-7'>
      <PlanPattern seed={plan.id * 911} count={74} />
      <p className='relative flex justify-between gap-3 text-sm font-semibold'>
        <span className='truncate'>{systemName}</span>
        <span className='shrink-0'>
          {mark || t(PLAN_PERIOD_LABEL_KEYS[props.period])}
        </span>
      </p>
      <p className='relative flex flex-wrap items-center gap-x-3 text-[clamp(2.25rem,5vw,3.5rem)] leading-tight font-normal tracking-tight'>
        <span className='min-w-0 break-words'>
          {localizedField(plan, 'title', language)}
        </span>
        {plan.period_prices && (
          <PlanQuotaDiscount
            plan={{ ...plan, period_prices: plan.period_prices }}
            period={props.period}
            className='text-sm tracking-normal'
          />
        )}
      </p>
      <dl className='relative flex items-end justify-between gap-3'>
        {facts.map((fact) => (
          <div key={fact.label} className='min-w-0'>
            <dt className='text-xs leading-tight'>{fact.label}</dt>
            <dd className='truncate text-base font-semibold tabular-nums'>
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

/** A card that turns over to show its back. */
export function PlanPass(props: {
  item: PublicPlan
  period: PlanPeriod
  toneClassName: string
  isTurned: boolean
  back: ReactNode
}) {
  return (
    <div className={cn('perspective-[1400px]', props.toneClassName)}>
      <div
        className='plan-pass mx-auto'
        data-turned={props.isTurned || undefined}
      >
        <div aria-hidden={props.isTurned} inert={props.isTurned}>
          <PlanPassFace item={props.item} period={props.period} />
        </div>
        <div
          inert={!props.isTurned}
          className='plan-pass-side plan-pass-back bg-raised flex flex-col justify-center gap-4.5 border border-(--plan-edge) p-4.5 sm:p-7'
        >
          {props.back}
        </div>
      </div>
    </div>
  )
}
