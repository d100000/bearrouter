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

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import { toIntlLocale } from '@/i18n/languages'
import { AVERAGE_SLA } from '@/lib/constants'

/** What the operator of the site promises about its service. */
const OFFICIAL_SHARE = 1

/**
 * Low prices do not mean a poor service. One figure fills the screen; the two
 * other promises stand below it in a line each.
 */
export function Assurance() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 2,
  })
  const promises = [
    {
      figure: percent.format(OFFICIAL_SHARE),
      label: t('Official sources'),
      text: t('Every model comes from its official source and is never faked.'),
    },
    {
      figure: t('24 hours'),
      label: t('Checked around the clock'),
      text: t('We test day and night whether the models work.'),
    },
  ]

  return (
    <section className='mx-auto flex w-full max-w-(--public-width) flex-col justify-center px-4 md:px-9 lg:min-h-[88svh]'>
      <AnimateInView className='flex flex-col items-start'>
        <p className='type-eyebrow text-primary'>{t('Always there')}</p>
        <h2 className='type-heading-sm relative mt-6'>
          <HolidayPile kind='text' />
          {t('Low price, stable service')}
        </h2>
        <dl className='mt-9 grid w-full gap-x-12 gap-y-6 sm:grid-cols-2'>
          <div className='text-pane flex flex-col items-start sm:col-span-2'>
            <dt className='type-heading-xs order-2 mt-3'>{t('Average SLA')}</dt>
            <dd className='type-display hero-title order-1 tabular-nums [--type-display-fluid:21vw] [--type-display-max:calc(var(--public-width)*0.17)]'>
              {percent.format(AVERAGE_SLA)}
            </dd>
            <dd className='hero-lead order-3 mt-3 max-w-120'>
              {t('When one route fails, your request moves on to the next.')}
            </dd>
          </div>
          {promises.map((promise) => (
            <div
              key={promise.label}
              className='border-line-strong text-pane mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t pt-5 text-sm'
            >
              <dt className='order-2 font-semibold'>{promise.label}</dt>
              <dd className='order-1 text-base font-semibold tabular-nums'>
                {promise.figure}
              </dd>
              <dd className='order-3 w-full text-pretty'>{promise.text}</dd>
            </div>
          ))}
        </dl>
      </AnimateInView>
    </section>
  )
}
