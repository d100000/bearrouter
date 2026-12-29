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
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import type { OwnSubscription } from '@/features/plans'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'

import type { Vendor } from '../lib/popular-models'
import { RouteMap } from './route-map'

export function PopularModels(props: {
  /** The vendors at the end of the route map. */
  vendors: Vendor[]
  modelCount: number
  /** Every vendor of the site, not only the ones listed here. */
  vendorCount: number
  ownSubscription: OwnSubscription | null
  mapRef?: Ref<HTMLDivElement>
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const figures = [
    { label: t('Models'), value: props.modelCount },
    { label: t('Vendors'), value: props.vendorCount },
  ].filter((figure) => figure.value > 0)

  if (props.vendors.length === 0) return null

  return (
    <section className='mx-auto flex w-full max-w-(--public-width) flex-col justify-center px-4 md:px-9 lg:min-h-svh'>
      <AnimateInView threshold={0.05} className='flex flex-col gap-12'>
        <div className='flex flex-wrap items-end justify-between gap-x-9 gap-y-9'>
          <div className='flex flex-col items-start'>
            <p className='type-eyebrow text-primary'>{t('Stronger models')}</p>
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
          <div className='flex flex-col gap-3 lg:items-end'>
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
            <Link
              to='/pricing'
              className='type-eyebrow text-warning py-3 underline-offset-4 hover:underline'
            >
              {t('See all models')}
            </Link>
          </div>
        </div>
        <RouteMap
          mapRef={props.mapRef}
          vendors={props.vendors}
          ownSubscription={props.ownSubscription}
        />
      </AnimateInView>
    </section>
  )
}
