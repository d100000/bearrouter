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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import {
  getSubscriptionBadgeKind,
  SubscriptionBadge,
  type OwnSubscription,
} from '@/features/plans'
import type { PricingModel } from '@/features/pricing/types'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { getLobeIcon } from '@/lib/lobe-icon'

export function PopularModels(props: {
  models: PricingModel[]
  /** Every model of the site, not only the ones listed here. */
  modelCount: number
  vendorCount: number
  ownSubscription: OwnSubscription | null
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const figures = [
    { label: t('Models'), value: props.modelCount },
    { label: t('Vendors'), value: props.vendorCount },
  ].filter((figure) => figure.value > 0)

  if (props.models.length === 0) return null

  return (
    <section className='mx-auto w-full max-w-7xl px-4 md:px-9'>
      <AnimateInView threshold={0.05} className='flex flex-col gap-9'>
        <div className='flex flex-wrap items-end justify-between gap-x-9 gap-y-3'>
          <div className='flex flex-col items-start'>
            <p className='type-eyebrow text-warning'>{t('Stronger models')}</p>
            <h2 className='type-heading-lg relative mt-6'>
              <HolidayPile kind='text' />
              {t('Always the latest models')}
            </h2>
            <p className='type-body mt-6 max-w-160'>
              {t(
                'To switch models, change one name in your request. Your key and address stay the same.'
              )}
            </p>
          </div>
          <Link
            to='/pricing'
            className='type-eyebrow text-warning py-3 underline-offset-4 hover:underline'
          >
            {t('See all models')}
          </Link>
        </div>
        <dl className='flex flex-wrap gap-x-15 gap-y-6'>
          {figures.map((figure) => (
            <div key={figure.label} className='flex flex-col-reverse gap-1'>
              <dt className='type-label'>{figure.label}</dt>
              <dd className='type-figure tabular-nums'>
                {formatNumber(figure.value, locale)}
              </dd>
            </div>
          ))}
        </dl>
        <ul className='border-line-strong grid border-t lg:grid-cols-2 lg:gap-x-12'>
          {props.models.map((model) => {
            const icon = model.icon || model.vendor_icon
            return (
              <li
                key={model.model_name}
                className='flex min-h-20 flex-wrap items-center gap-x-4 gap-y-1 border-b py-3'
              >
                {icon && (
                  <span aria-hidden='true' className='shrink-0'>
                    {getLobeIcon(icon, 24)}
                  </span>
                )}
                <div className='min-w-0 flex-1'>
                  <p className='text-lg break-words'>{model.model_name}</p>
                  {model.vendor_name && (
                    <p className='text-muted-foreground text-sm'>
                      {model.vendor_name}
                    </p>
                  )}
                </div>
                <SubscriptionBadge
                  kind={getSubscriptionBadgeKind(
                    model.model_name,
                    model.subscription,
                    props.ownSubscription
                  )}
                />
              </li>
            )
          })}
        </ul>
      </AnimateInView>
    </section>
  )
}
