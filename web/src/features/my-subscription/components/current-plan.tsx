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
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { StatusBadge } from '@/components/status-badge'
import {
  getPlanToneClass,
  PlanPassFace,
  publicPlansQueryOptions,
} from '@/features/plans'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDate } from '../lib/format'
import { EXPIRING_DAYS, PERIOD_NAME_KEYS } from '../lib/labels'
import type { MySubscription } from '../types'
import { QuotaWindows } from './quota-windows'
import { Stat, StatRow } from './stat'

/** The plan someone holds: its card, status, quota windows and limits. */
export function CurrentPlan(props: { subscription: MySubscription }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const { subscription } = props
  const isExpiring = subscription.days_left <= EXPIRING_DAYS

  return (
    <div className='@container'>
      <div className='grid items-center gap-x-12 gap-y-9 @4xl:grid-cols-[24rem_minmax(0,1fr)]'>
        <SubscriptionPass subscription={subscription} />
        <div className='flex min-w-0 flex-col gap-9'>
          <div className='flex flex-wrap items-center gap-x-6 gap-y-2 text-sm'>
            <StatusBadge
              variant={isExpiring ? 'warning' : 'success'}
              label={isExpiring ? t('Expiring soon') : t('Active')}
              copyable={false}
            />
            <span>{t(PERIOD_NAME_KEYS[subscription.period])}</span>
          </div>
          <StatRow className='lg:grid-cols-2'>
            <Stat
              label={t('Expires')}
              value={t('{{count}} days left', {
                count: subscription.days_left,
              })}
              hint={formatDate(subscription.end_time, locale)}
            />
            <Stat
              label={t('Requests per minute')}
              value={
                subscription.rpm > 0
                  ? formatNumber(subscription.rpm, locale)
                  : t('Unlimited')
              }
            />
          </StatRow>
        </div>
      </div>
      <div className='mt-12'>
        <QuotaWindows windows={subscription.windows} />
      </div>
    </div>
  )
}

/** The card of the plan, with the terms that were bought: the plan on sale may
 * have changed since. */
function SubscriptionPass(props: { subscription: MySubscription }) {
  const { subscription } = props
  const { plan } = subscription
  const plans = useQuery(publicPlansQueryOptions).data ?? []
  const place = plans.findIndex((item) => item.plan.id === plan.id)
  // A plan no longer on sale takes the colour of its level.
  const level = plans.filter(
    (item) => item.plan.level_rank < plan.level_rank
  ).length
  const month = subscription.windows.find((window) => window.key === 'month')

  return (
    <div
      className={cn(
        'plan-pass w-full max-w-md',
        getPlanToneClass(place < 0 ? level : place, plans.length)
      )}
    >
      <PlanPassFace
        item={{
          plan: {
            ...plan,
            window_month_quota: month?.limit ?? 0,
            max_concurrency: subscription.max_concurrency,
          },
          model_count: subscription.all_models
            ? undefined
            : (subscription.models?.length ?? 0),
        }}
        period={subscription.period}
      />
    </div>
  )
}
