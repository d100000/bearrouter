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

import { HolidayPile } from '@/features/holiday'
import { toIntlLocale } from '@/i18n/languages'
import { AVERAGE_SLA } from '@/lib/constants'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { getAllModels, haveSameModels } from '../lib/models'
import {
  getBestQuotaSaving,
  getLowestMonthlyPrice,
  isSameQuotaSaving,
} from '../lib/pricing'
import type { PublicPlan } from '../types'

/**
 * What the plans are worth, in the title: the discount on the quota, worked
 * out from the plans on sale. Without a discount the title makes no claim.
 */
export function PlansHero(props: {
  plans: PublicPlan[]
  /** Only the title and a line, for a console page that has its own title. */
  compact?: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const plans = props.plans.map((item) => item.plan)
  const saving = getBestQuotaSaving(plans)
  const lowest = getLowestMonthlyPrice(plans)
  const modelCount = formatNumber(getAllModels(props.plans).length, locale)
  const Title = props.compact ? 'h3' : 'h1'

  const title = saving ? (
    <>
      {!isSameQuotaSaving(plans) && <span>{t('Up to')}</span>}{' '}
      <span
        className={cn(
          'tabular-nums',
          !props.compact &&
            'type-display [--type-display-min:4.5rem] [--type-display-fluid:8.5vw]'
        )}
      >
        {t('-{{percent}}%', {
          percent: saving.percent,
          tenths: formatNumber(saving.tenths, locale, {
            maximumFractionDigits: 1,
          }),
        })}
      </span>{' '}
      <span>{t('on model quota')}</span>
    </>
  ) : (
    t('Plans and pricing')
  )
  const lead =
    lowest === null
      ? t(
          'Pay a fixed price and use the included models within rolling quotas.'
        )
      : t(
          'From {{price}} a month. One fixed price, {{models}} models within 5-hour, weekly and monthly quotas.',
          {
            price: formatBillingCurrencyFromUSD(lowest, { locale }),
            models: modelCount,
          }
        )

  if (props.compact) {
    return (
      <div className='flex flex-col gap-1.5'>
        <Title className='type-heading-sm relative w-fit'>
          <HolidayPile kind='text' />
          {title}
        </Title>
        <p className='text-sm'>{lead}</p>
      </div>
    )
  }

  const facts = [
    {
      figure: modelCount,
      label: haveSameModels(props.plans)
        ? t('models in every plan')
        : t('models across the plans'),
    },
    {
      figure: new Intl.NumberFormat(locale, {
        style: 'percent',
        maximumFractionDigits: 2,
      }).format(AVERAGE_SLA),
      label: t('Average SLA'),
    },
    {
      figure: formatNumber(0, locale),
      label: t('automatic charges'),
      // On a phone the payment bar says so.
      className: 'max-md:hidden',
    },
  ]
  return (
    <div className='grid items-end gap-x-15 gap-y-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-y-9'>
      <div className='flex min-w-0 flex-col gap-1.5'>
        {/* A phone needs the room to show every plan at once. */}
        <p className='type-eyebrow text-primary max-md:hidden'>
          {t('Subscription plans')}
        </p>
        <Title className='type-heading-lg relative flex w-fit flex-wrap items-baseline gap-x-4.5'>
          <HolidayPile kind='text' />
          {title}
        </Title>
        <p className='max-w-160 text-sm text-pretty md:text-base'>{lead}</p>
      </div>
      <dl className='flex flex-wrap gap-x-4 gap-y-0.5 md:grid md:grid-cols-3 md:gap-0'>
        {facts.map((fact) => (
          <div
            key={fact.label}
            className={cn(
              'md:border-line-strong flex items-baseline gap-1.5 md:flex-col-reverse md:justify-end md:gap-1 md:border-s md:ps-6 md:first:border-s-0 md:first:ps-0',
              fact.className
            )}
          >
            <dt className='order-2 text-xs md:order-none md:text-sm'>
              {fact.label}
            </dt>
            <dd className='md:type-figure text-sm font-semibold tabular-nums'>
              {fact.figure}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
