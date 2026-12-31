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
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

import { useSystemConfig } from '@/hooks/use-system-config'
import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { SAMPLE_MODELS, usePlanEstimator } from '../hooks/use-plan-estimates'
import type { PlanChoice } from '../lib/choice'
import { pickLocalized } from '../lib/localized'
import { PLAN_PERIOD_LABEL_KEYS, PLAN_PERIOD_UNIT_KEYS } from '../lib/pricing'
import { getPlanToneClass } from '../lib/tone'
import { PlanWindows } from './plan-details'
import { PlanOrderButton, PlanPriceNote } from './plan-order'
import { PlanPattern } from './plan-pattern'
import {
  PlanListPrice,
  PlanMonthQuota,
  PlanQuotaDiscount,
  PlanQuotaMultiple,
} from './plan-quota-deal'

/** The plans side by side, each with its price, its button and what it holds. */
export function PlanPasses(props: {
  /** One per plan, for the same billing period. */
  choices: PlanChoice[]
  value: number
  currentPlanId?: number
  onChange: (planId: number) => void
  ref?: Ref<HTMLDivElement>
}) {
  const { t, i18n } = useTranslation()
  const { systemName } = useSystemConfig()
  const estimate = usePlanEstimator()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { choices } = props
  const plans = choices.map((choice) => choice.item.plan)

  return (
    <div
      ref={props.ref}
      className='mx-auto grid w-full grid-cols-[repeat(auto-fit,minmax(min(100%,14.5rem),1fr))] gap-4.5 xl:gap-6'
      // One plan alone keeps the width of a card.
      style={{ maxWidth: `${choices.length * 28}rem` }}
    >
      {choices.map((choice, index) => {
        const { plan } = choice.item
        const copy = pickLocalized(plan, ['title', 'subtitle'], language)
        const isChosen = plan.id === props.value
        const tasks = estimate(choice.item)
          .filter((row) => row.codingTasks !== null)
          .slice(0, SAMPLE_MODELS)
        const limits: string[] = []
        if (plan.max_concurrency > 0) {
          limits.push(
            t('{{limit}} requests at the same time', {
              limit: formatNumber(plan.max_concurrency, locale),
            })
          )
        }
        if (plan.rpm > 0) {
          limits.push(
            t('{{limit}} requests per minute', {
              limit: formatNumber(plan.rpm, locale),
            })
          )
        }
        let mark = t(PLAN_PERIOD_LABEL_KEYS[choice.period])
        if (plan.id === props.currentPlanId) mark = t('Current plan')
        else if (plan.recommended) mark = t('Recommended')

        return (
          <section
            key={plan.id}
            aria-label={copy.title}
            className={cn(
              // The rows of the cards line up, however long a text is.
              'plan-ground relative row-span-4 grid grid-rows-subgrid gap-y-4.5 overflow-hidden rounded-xl p-5 transition-transform duration-200 motion-reduce:transition-none xl:p-7',
              getPlanToneClass(index, choices.length),
              isChosen && 'ring-foreground -translate-y-3 ring-1'
            )}
          >
            <PlanPattern
              seed={plan.id * 911}
              count={74}
              className='h-60 opacity-35'
            />
            <button
              type='button'
              aria-pressed={isChosen}
              aria-label={t('Show {{plan}}', { plan: copy.title })}
              className='focus-visible:ring-ring absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-inset'
              onClick={() => props.onChange(plan.id)}
            />
            <div className='pointer-events-none relative flex flex-col gap-1.5'>
              <p className='mb-3 flex justify-between gap-3 text-sm font-semibold'>
                <span className='truncate'>{systemName}</span>
                <span className='shrink-0'>{mark}</span>
              </p>
              <p className='type-heading break-words'>{copy.title}</p>
              {copy.subtitle && <p className='text-sm'>{copy.subtitle}</p>}
            </div>
            <div className='pointer-events-none relative flex flex-col gap-1.5'>
              {/* On a line of its own, so that it stands at one place in every card. */}
              <p className='flex flex-wrap items-center gap-x-3 gap-y-1.5'>
                <PlanListPrice plan={plan} period={choice.period} />
                <PlanQuotaDiscount plan={plan} period={choice.period} strong />
              </p>
              <p className='flex flex-wrap items-baseline gap-x-2'>
                <span className='type-heading-lg tabular-nums'>
                  {choice.price === null
                    ? '–'
                    : formatBillingCurrencyFromUSD(choice.price, { locale })}
                </span>
                <span className='text-sm'>
                  {t(PLAN_PERIOD_UNIT_KEYS[choice.period])}
                </span>
              </p>
              <PlanMonthQuota plan={plan} period={choice.period} amount />
              <PlanQuotaMultiple
                plan={plan}
                plans={plans}
                className='text-sm font-semibold tabular-nums'
              />
              {(choice.period !== 'month' || choice.action === 'upgrade') && (
                <p className='text-xs tabular-nums'>
                  <PlanPriceNote
                    // One amount saved is enough: the one above is larger.
                    choice={{ ...choice, saving: 0 }}
                  />
                </p>
              )}
            </div>
            <div className='relative flex flex-col gap-2'>
              <PlanOrderButton
                choice={choice}
                variant={isChosen ? 'default' : 'outline'}
                className='w-full'
              />
              {choice.action !== 'none' && choice.price !== null && (
                <p className='pointer-events-none text-center text-xs'>
                  {t('No automatic charge when it ends')}
                </p>
              )}
            </div>
            <div className='divide-line pointer-events-none relative mt-1.5 flex flex-col divide-y border-t *:py-4.5 *:last:pb-0'>
              <PlanWindows plan={plan} />
              {tasks.length > 0 && (
                <div className='flex flex-col gap-1.5'>
                  <p className='text-xs'>
                    {t('Coding tasks a month on one model alone, roughly')}
                  </p>
                  <dl className='text-sm'>
                    {tasks.map((row) => (
                      <div
                        key={row.name}
                        className='flex justify-between gap-3 py-0.5'
                      >
                        <dt className='min-w-0 [overflow-wrap:anywhere]'>
                          {row.name}
                        </dt>
                        <dd className='font-semibold tabular-nums'>
                          {formatNumber(row.codingTasks, locale)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
              {limits.length > 0 && (
                <p className='text-xs tabular-nums'>{limits.join(' · ')}</p>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
