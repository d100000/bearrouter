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

import { formatQuotaAsMoney } from '../lib/pricing'
import type { Plan } from '../types'
import { DotList } from './dot-list'

/** How the three quotas of a plan run, and what to do when one is used up. */
export function PlanQuotaGuide(props: { plan: Plan; heading: 'h2' | 'h4' }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { plan, heading: Heading } = props
  const fromStart = t(
    'Counted from the day your plan starts, refills by itself.'
  )
  const windows = [
    {
      label: t('Every 5 hours'),
      quota: plan.window_5h_quota,
      note: t('Counted from your first request, refills by itself.'),
    },
    {
      label: t('Every week'),
      quota: plan.window_week_quota,
      note: fromStart,
    },
    {
      label: t('Every month'),
      quota: plan.window_month_quota,
      note: fromStart,
    },
  ]
  const largest = Math.max(...windows.map((window) => window.quota))

  return (
    <div className='flex min-w-0 flex-col gap-9'>
      <section className='flex flex-col gap-4.5'>
        <Heading className='type-heading-2xs'>
          {t('How are the quotas counted?')}
        </Heading>
        <dl className='flex flex-col gap-4.5'>
          {windows.map((window) => (
            <div
              key={window.label}
              className='grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1.5'
            >
              <dt className='text-sm'>{window.label}</dt>
              <dd className='text-xl font-semibold tabular-nums'>
                {window.quota > 0
                  ? formatQuotaAsMoney(window.quota, { locale })
                  : t('Unlimited')}
              </dd>
              <dd aria-hidden='true' className='bg-line col-span-2 h-0.5'>
                <div
                  className='bg-primary h-full'
                  style={{
                    width: `${window.quota > 0 ? Math.max(4, (window.quota / largest) * 100) : 100}%`,
                  }}
                />
              </dd>
              <dd className='col-span-2 text-xs'>{window.note}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className='flex flex-col gap-4.5'>
        <Heading className='type-heading-2xs'>
          {t('What happens when the quota is used up?')}
        </Heading>
        <DotList
          className='flex-col'
          items={[
            t('Wait until the quota refills'),
            t(
              'Go on with your balance, pay as you go; you can turn this off or set a daily limit'
            ),
            t(
              'Upgrade for the difference: it applies at once and the end date stays'
            ),
          ]}
        />
      </section>
    </div>
  )
}
