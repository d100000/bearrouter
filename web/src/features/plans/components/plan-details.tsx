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
import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { localizedField } from '../lib/localized'
import { formatQuotaAsMoney } from '../lib/pricing'
import type { Plan } from '../types'

/** The three rolling quotas of a plan side by side. */
export function PlanWindows(props: { plan: Plan; className?: string }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { plan } = props
  const windows = [
    { label: t('Every 5 hours'), quota: plan.window_5h_quota },
    { label: t('Every week'), quota: plan.window_week_quota },
    { label: t('Every month'), quota: plan.window_month_quota },
  ]

  return (
    <dl className={cn('flex justify-between gap-4', props.className)}>
      {windows.map((window) => (
        <div key={window.label} className='min-w-0'>
          <dt className='text-xs'>{window.label}</dt>
          <dd className='text-xl font-semibold tabular-nums'>
            {window.quota > 0
              ? formatQuotaAsMoney(window.quota, { locale })
              : t('Unlimited')}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** What the plan says about itself, and its limits. */
export function PlanPerks(props: { plan: Plan }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const locale = toIntlLocale(language)
  const { plan } = props
  const perks = localizedField(plan, 'description', language)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  if (plan.max_concurrency > 0) {
    perks.push(
      t('{{limit}} requests at the same time', {
        limit: formatNumber(plan.max_concurrency, locale),
      })
    )
  }
  if (plan.rpm > 0) {
    perks.push(
      t('{{limit}} requests per minute', {
        limit: formatNumber(plan.rpm, locale),
      })
    )
  }

  return (
    <ul className='flex flex-col gap-2.5 text-sm'>
      {perks.map((perk) => (
        <li key={perk} className='flex items-start gap-3'>
          <Check aria-hidden='true' className='mt-1 size-4 shrink-0' />
          <span className='min-w-0 break-words'>{perk}</span>
        </li>
      ))}
    </ul>
  )
}
