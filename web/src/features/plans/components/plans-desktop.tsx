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
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { HolidayPile } from '@/features/holiday'
import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import type { PlanChoice } from '../lib/choice'
import { localizedField } from '../lib/localized'
import type { PlanPeriod, PublicPlan } from '../types'
import { PlanCompareTable } from './plan-compare-table'
import { PlanDeck } from './plan-deck'
import { PlanModels, PlanPerks, PlanWindows } from './plan-details'
import { PlanFaq } from './plan-faq'
import { PlanOrderButton, PlanPriceNote } from './plan-order'
import { PlanPeriodSwitch } from './plan-period-switch'
import { PlanQuotaDeal } from './plan-quota-deal'

/**
 * How much of the plans is shown: a page of its own, a part of a console page
 * under its title, or only the cards and the order as a step that has a title.
 */
export type PlansVariant = 'page' | 'section' | 'step'

export type PlansViewProps = {
  plans: PublicPlan[]
  choice: PlanChoice
  currentPlanId?: number
  onPlanChange: (planId: number) => void
  onPeriodChange: (period: PlanPeriod) => void
  variant?: PlansVariant
}

/** A fan of plan cards, the price of the chosen one and all that it holds. */
export function PlansDesktop(props: PlansViewProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { choice } = props
  const { plan } = choice.item
  const title = localizedField(plan, 'title', language)
  const topRef = useRef<HTMLDivElement>(null)
  const isSection = props.variant === 'section'
  const isStep = props.variant === 'step'
  const Title = isSection ? 'h3' : 'h1'
  const Heading = isSection ? 'h4' : 'h2'

  return (
    <div
      ref={topRef}
      className='@container flex scroll-mt-24 flex-col gap-24 overflow-x-clip'
    >
      <div className='flex flex-col items-center gap-3'>
        {!isStep && (
          <>
            <Title className='type-heading-sm relative text-center'>
              <HolidayPile kind='text' />
              {t('Pick your card')}
            </Title>
            <p className='text-center text-sm'>
              {t(
                'Pay a fixed price and use the included models within rolling quotas.'
              )}
            </p>
          </>
        )}
        <PlanDeck
          plans={props.plans}
          period={choice.period}
          value={plan.id}
          currentPlanId={props.currentPlanId}
          onChange={props.onPlanChange}
        />
        <section
          aria-label={title}
          className='mt-6 grid w-full max-w-5xl items-center gap-x-15 gap-y-9 @2xl:grid-cols-2'
        >
          <div className='flex min-w-0 flex-col items-start gap-3'>
            <p className='type-heading-lg tabular-nums'>
              {choice.price === null
                ? '–'
                : formatBillingCurrencyFromUSD(choice.price, { locale })}
            </p>
            <p className='text-sm'>
              <PlanPriceNote choice={choice} />
            </p>
            <PlanQuotaDeal plan={plan} period={choice.period} />
            {choice.periods.length > 1 && (
              <PlanPeriodSwitch
                plans={[plan]}
                periods={choice.periods}
                value={choice.period}
                onChange={props.onPeriodChange}
                pill
              />
            )}
          </div>
          <div className='flex min-w-0 flex-col gap-4.5'>
            <PlanWindows plan={plan} />
            <PlanOrderButton choice={choice} />
            <p className='text-center text-xs text-balance'>
              {t('It ends by itself and never renews automatically.')}{' '}
              {t('Subscriptions cannot be downgraded or refunded.')}
            </p>
          </div>
        </section>
      </div>

      {!isStep && (
        <>
          <section
            aria-label={t('Included in {{plan}}', { plan: title })}
            className='grid grid-cols-1 gap-x-15 gap-y-12 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
          >
            <div className='flex min-w-0 flex-col gap-4.5'>
              <Heading className='type-heading-2xs'>
                {t('What a month of {{plan}} is good for', { plan: title })}
              </Heading>
              <PlanModels key={plan.id} item={choice.item} />
            </div>
            <div className='flex min-w-0 flex-col gap-4.5'>
              <Heading className='type-heading-2xs'>
                {t('Included in {{plan}}', { plan: title })}
              </Heading>
              <PlanPerks plan={plan} />
            </div>
          </section>

          <section className='flex flex-col gap-6'>
            <Heading className='type-heading-xs'>
              {t('All plans compared')}
            </Heading>
            <PlanCompareTable
              plans={props.plans}
              currentPlanId={props.currentPlanId}
              period={choice.period}
              onPeriodChange={props.onPeriodChange}
              onChoose={(planId) => {
                props.onPlanChange(planId)
                topRef.current?.scrollIntoView({ behavior: 'smooth' })
              }}
            />
          </section>

          <section className='flex max-w-4xl flex-col gap-4.5'>
            <Heading className='type-heading-xs'>
              {t('Questions before you buy')}
            </Heading>
            <PlanFaq />
          </section>
        </>
      )}
    </div>
  )
}
