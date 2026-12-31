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

import { localizedField } from '../lib/localized'
import { PLAN_PERIOD_LABEL_KEYS } from '../lib/pricing'
import { PlanPerks } from './plan-details'
import { PlanFaq } from './plan-faq'
import { PlanHoliday } from './plan-holiday'
import { PlanModels } from './plan-models'
import { PlanOptions } from './plan-options'
import { PlanOrderButton } from './plan-order'
import { PlanPeriodSwitch } from './plan-period-switch'
import { PlanListPrice } from './plan-quota-deal'
import { PlanQuotaGuide } from './plan-quota-guide'
import { PlanTerms } from './plan-terms'
import type { PlansViewProps } from './plans-desktop'
import { PlansHero } from './plans-hero'

/** A line per plan, and a bar at the thumb that leads to the payment. */
export function PlansPhone(props: PlansViewProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { choice } = props
  const { plan } = choice.item
  const title = localizedField(plan, 'title', language)
  const { variant = 'page' } = props
  const isStep = variant === 'step'
  const Heading = variant === 'section' ? 'h4' : 'h2'
  const format = (amount: number) =>
    formatBillingCurrencyFromUSD(amount, { locale })

  return (
    <div className={cn('flex flex-col gap-6', variant === 'page' && 'pb-24')}>
      {!isStep && (
        <PlansHero plans={props.plans} compact={variant === 'section'} />
      )}
      <div className='flex flex-col gap-3'>
        {!isStep && <PlanHoliday plans={props.plans} choice={choice} short />}
        {choice.periods.length > 1 && (
          <PlanPeriodSwitch
            plans={props.plans.map((item) => item.plan)}
            periods={choice.periods}
            value={choice.period}
            onChange={props.onPeriodChange}
            className='w-full'
            pill
          />
        )}
        <PlanOptions
          choices={props.choices}
          value={plan.id}
          currentPlanId={props.currentPlanId}
          onChange={props.onPlanChange}
        />
      </div>
      <PlanTerms item={choice.item} period={choice.period} />
      {!isStep && (
        <>
          <section className='mt-3'>
            <PlanModels
              item={choice.item}
              heading={
                <Heading className='type-heading-2xs'>
                  {t('What a month of {{plan}} is good for', { plan: title })}
                </Heading>
              }
            />
          </section>
          <section className='mt-3 flex flex-col gap-3'>
            <Heading className='type-heading-2xs'>
              {t('Included in {{plan}}', { plan: title })}
            </Heading>
            <PlanPerks plan={plan} />
          </section>
          <div className='mt-3'>
            <PlanQuotaGuide plan={plan} heading={Heading} />
          </div>
          <section className='mt-3 flex flex-col gap-3'>
            <Heading className='type-heading-2xs'>
              {t('Questions before you buy')}
            </Heading>
            <PlanFaq />
          </section>
        </>
      )}
      <div
        className={cn(
          'flex items-center justify-between gap-4',
          !isStep &&
            'bg-raised border-line-strong z-40 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]',
          variant === 'page' && 'fixed inset-x-0 bottom-0',
          // In the console it leaves with the plans: more follows below them.
          // The offset makes up for the padding at the end of a console page.
          variant === 'section' && 'sticky -bottom-9 -mx-4'
        )}
      >
        <p className='flex min-w-0 flex-col'>
          <span className='text-2xl font-normal tabular-nums'>
            {choice.price === null ? '–' : format(choice.price)}
            <PlanListPrice
              plan={plan}
              period={choice.period}
              className='ms-2 text-sm'
              bare
            />
          </span>
          <span className='flex flex-wrap gap-x-2 text-xs'>
            <span>{t(PLAN_PERIOD_LABEL_KEYS[choice.period])}</span>
            {choice.saving > 0 && (
              <span className='text-warning'>
                {t('Save {{amount}}', { amount: format(choice.saving) })}
              </span>
            )}
            {choice.action !== 'none' && choice.price !== null && (
              <span>{t('No automatic charge when it ends')}</span>
            )}
          </span>
        </p>
        <PlanOrderButton choice={choice} short />
      </div>
    </div>
  )
}
