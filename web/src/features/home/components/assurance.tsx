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

/** What the operator of the site promises about its service. */
const AVERAGE_SLA = 0.9999
const OFFICIAL_SHARE = 1

/** Low prices do not mean a poor service: three figures say why. */
export function Assurance() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 2,
  })
  const promises = [
    {
      figure: percent.format(AVERAGE_SLA),
      label: t('Average SLA'),
      text: t('When one route fails, your request moves on to the next.'),
    },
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
    <section className='mx-auto w-full max-w-(--public-width) px-4 md:px-9'>
      <AnimateInView className='flex flex-col gap-12'>
        <div className='flex flex-col items-start'>
          <p className='type-eyebrow text-primary'>{t('Always there')}</p>
          <h2 className='type-heading-lg relative mt-6'>
            <HolidayPile kind='text' />
            {t('Low price, stable service')}
          </h2>
        </div>
        <dl className='grid grid-cols-1 gap-x-12 gap-y-9 sm:grid-cols-3'>
          {promises.map((promise) => (
            <div
              key={promise.label}
              className='border-line-strong text-pane flex flex-col gap-1.5 border-t pt-6'
            >
              <dt className='order-2 text-base font-semibold'>
                {promise.label}
              </dt>
              <dd className='type-heading-lg order-1 tabular-nums'>
                {promise.figure}
              </dd>
              <dd className='order-3 text-sm text-pretty'>{promise.text}</dd>
            </div>
          ))}
        </dl>
      </AnimateInView>
    </section>
  )
}
