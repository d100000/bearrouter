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

import { useScrolledPast } from '@/hooks/use-scrolled-past'
import { cn } from '@/lib/utils'

import type { PlanChoice } from '../lib/choice'
import { localizedField } from '../lib/localized'
import type { PlanPeriod, PublicPlan } from '../types'
import { PlanBuyBar } from './plan-buy-bar'
import { PlanCompareTable } from './plan-compare-table'
import { PlanFaq } from './plan-faq'
import { PlanHoliday } from './plan-holiday'
import { PlanModels } from './plan-models'
import { PlanPasses } from './plan-passes'
import { PlanPeriodSwitch } from './plan-period-switch'
import { PlanQuotaGuide } from './plan-quota-guide'
import { PlanTerms } from './plan-terms'
import { PlansHero } from './plans-hero'

/**
 * How much of the plans is shown: a page of its own, a part of a console page
 * under its title, or only the cards and the order as a step that has a title.
 */
export type PlansVariant = 'page' | 'section' | 'step'

export type PlansViewProps = {
  plans: PublicPlan[]
  choice: PlanChoice
  /** The same period for every plan, in the order of the plans. */
  choices: PlanChoice[]
  currentPlanId?: number
  onPlanChange: (planId: number) => void
  onPeriodChange: (period: PlanPeriod) => void
  variant?: PlansVariant
}

/** The plan cards side by side, and below them all that the chosen one holds. */
export function PlansDesktop(props: PlansViewProps) {
  const { t, i18n } = useTranslation()
  const { choice, choices, variant = 'page' } = props
  const { plan } = choice.item
  const title = localizedField(
    plan,
    'title',
    i18n.resolvedLanguage || i18n.language
  )
  const cardsRef = useRef<HTMLDivElement>(null)
  // The cards and the bar never show their filled buttons together.
  const showsBar = useScrolledPast(cardsRef) && variant !== 'step'
  const isStep = variant === 'step'
  const Heading = variant === 'section' ? 'h4' : 'h2'

  return (
    <div className='@container'>
      <div className='flex flex-col gap-24'>
        <div className='flex flex-col gap-6'>
          {!isStep && (
            <PlansHero plans={props.plans} compact={variant === 'section'} />
          )}
          {!isStep && <PlanHoliday plans={props.plans} choice={choice} />}
          {choice.periods.length > 1 && (
            <PlanPeriodSwitch
              className='self-end'
              plans={props.plans.map((item) => item.plan)}
              periods={choice.periods}
              value={choice.period}
              onChange={props.onPeriodChange}
              pill
            />
          )}
          <div className='pt-3'>
            <PlanPasses
              ref={cardsRef}
              choices={choices}
              value={plan.id}
              currentPlanId={props.currentPlanId}
              onChange={props.onPlanChange}
            />
          </div>
          <PlanTerms
            item={choice.item}
            period={choice.period}
            className='text-center'
          />
        </div>

        {!isStep && (
          <>
            <section
              aria-label={t('Included in {{plan}}', { plan: title })}
              className='grid grid-cols-1 gap-x-15 gap-y-12 @4xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
            >
              <div className='min-w-0'>
                <PlanModels
                  item={choice.item}
                  heading={
                    <Heading className='type-heading-2xs'>
                      {t('What a month of {{plan}} is good for', {
                        plan: title,
                      })}
                    </Heading>
                  }
                />
              </div>
              <PlanQuotaGuide plan={plan} heading={Heading} />
            </section>

            <section className='flex flex-col gap-6'>
              <Heading className='type-heading-xs'>
                {t('All plans compared')}
              </Heading>
              <PlanCompareTable
                choices={choices}
                value={plan.id}
                currentPlanId={props.currentPlanId}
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
      {showsBar && (
        <PlanBuyBar
          plans={props.plans}
          choice={choice}
          onPlanChange={props.onPlanChange}
          className={cn(
            variant === 'page' && 'fixed inset-x-0 bottom-0',
            // In the console it leaves with the plans: more follows below them.
            // The offset makes up for the padding at the end of the page.
            variant === 'section' &&
              'sticky -bottom-9 mt-6 rounded-t-xl border-x'
          )}
        />
      )}
    </div>
  )
}
