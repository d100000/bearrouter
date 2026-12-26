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
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { cn } from '@/lib/utils'

import { pickLocalized } from '../lib/localized'
import {
  formatQuotaAsMoney,
  getPlanPrice,
  PLAN_PERIOD_MONTHS,
} from '../lib/pricing'
import { getPlanToneClass } from '../lib/tone'
import type { PlanPeriod, PublicPlan } from '../types'
import { PlanPattern } from './plan-pattern'
import { PlanQuotaDiscount } from './plan-quota-deal'

/** The swipe has ended when the list has not moved for this long. */
const SETTLE_MS = 120

/** The plans as a row of cards on a phone: the one in the middle is chosen. */
export function PlanSwipe(props: {
  plans: PublicPlan[]
  period: PlanPeriod
  value: number
  currentPlanId?: number
  onChange: (planId: number) => void
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const listRef = useRef<HTMLDivElement>(null)
  const settleTimer = useRef(0)
  const hasPlaced = useRef(false)

  useEffect(() => {
    const list = listRef.current
    const card = list?.querySelector<HTMLElement>(
      `[data-plan='${props.value}']`
    )
    if (!list || !card) return
    list.scrollTo?.({
      left: card.offsetLeft - (list.clientWidth - card.offsetWidth) / 2,
      behavior: hasPlaced.current ? 'smooth' : 'instant',
    })
    hasPlaced.current = true
  }, [props.value])
  useEffect(() => () => window.clearTimeout(settleTimer.current), [])

  const chooseMiddle = () => {
    const list = listRef.current
    if (!list) return
    const middle = list.scrollLeft + list.clientWidth / 2
    const distance = (card: HTMLElement) =>
      Math.abs(card.offsetLeft + card.offsetWidth / 2 - middle)
    const [nearest] = [
      ...list.querySelectorAll<HTMLElement>('[data-plan]'),
    ].sort((a, b) => distance(a) - distance(b))
    const planId = Number(nearest?.dataset.plan)
    if (planId && planId !== props.value) props.onChange(planId)
  }

  return (
    <RadioGroup
      ref={listRef}
      aria-label={t('Plan')}
      value={String(props.value)}
      onValueChange={(value) => props.onChange(Number(value))}
      onScroll={() => {
        window.clearTimeout(settleTimer.current)
        settleTimer.current = window.setTimeout(chooseMiddle, SETTLE_MS)
      }}
      className='no-scrollbar relative flex snap-x snap-mandatory gap-3 overflow-x-auto px-[9vw] py-1'
    >
      {props.plans.map((item, index) => {
        const { plan } = item
        const copy = pickLocalized(plan, ['title', 'subtitle'], language)
        const price = getPlanPrice(plan, props.period)
        const month = plan.window_month_quota
        let mark = ''
        if (plan.id === props.currentPlanId) mark = t('Current plan')
        else if (plan.recommended) mark = t('Recommended')
        return (
          <Label
            key={plan.id}
            data-plan={plan.id}
            className={cn(
              'plan-ground has-data-checked:border-foreground has-data-checked:ring-foreground relative flex w-[82vw] shrink-0 snap-center flex-col items-start gap-1.5 overflow-hidden rounded-xl p-5 has-data-checked:ring-1',
              getPlanToneClass(index, props.plans.length)
            )}
          >
            <PlanPattern seed={plan.id * 131} count={26} />
            <RadioGroupItem value={String(plan.id)} className='sr-only' />
            <span className='relative flex w-full items-baseline justify-between gap-3'>
              <span className='type-heading-xs min-w-0 break-words'>
                {copy.title}
              </span>
              {mark && <span className='shrink-0 text-xs'>{mark}</span>}
            </span>
            {copy.subtitle && (
              <span className='relative text-sm font-normal'>
                {copy.subtitle}
              </span>
            )}
            <span className='relative mt-2 text-4xl font-normal tracking-tight tabular-nums'>
              {price === null
                ? '–'
                : formatBillingCurrencyFromUSD(
                    price / PLAN_PERIOD_MONTHS[props.period],
                    { locale }
                  )}
              <span className='ms-1.5 text-sm tracking-normal'>
                {t('/ month')}
              </span>
            </span>
            <span className='relative flex flex-wrap items-center gap-2.5 text-sm font-normal'>
              {month > 0
                ? t('{{amount}} of quota a month', {
                    amount: formatQuotaAsMoney(month, { locale }),
                  })
                : t('Unlimited')}
              <PlanQuotaDiscount plan={plan} period={props.period} />
            </span>
          </Label>
        )
      })}
    </RadioGroup>
  )
}
