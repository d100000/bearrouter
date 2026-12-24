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

import { StatusBadge } from '@/components/status-badge'
import { localizedField } from '@/features/plans'
import { formatNumber } from '@/lib/format'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { formatDate } from '../lib/format'
import { EXPIRING_DAYS, PERIOD_NAME_KEYS } from '../lib/labels'
import type { MySubscription } from '../types'
import { QuotaWindows } from './quota-windows'
import { Stat, StatRow } from './stat'

/** The plan someone holds: name, status, quota windows and limits. */
export function CurrentPlan(props: { subscription: MySubscription }) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const { subscription } = props
  const isExpiring = subscription.days_left <= EXPIRING_DAYS
  const formatLimit = (limit: number) =>
    limit > 0 ? formatNumber(limit, locale) : t('Unlimited')

  return (
    <div className='flex flex-col gap-12'>
      <div className='flex flex-col gap-3'>
        <p className='type-heading-sm break-words'>
          {localizedField(subscription.plan, 'title', language)}
        </p>
        <div className='text-muted-foreground flex flex-wrap items-center gap-x-6 gap-y-2 text-sm'>
          <StatusBadge
            variant={isExpiring ? 'warning' : 'success'}
            label={isExpiring ? t('Expiring soon') : t('Active')}
            copyable={false}
          />
          <span>{t(PERIOD_NAME_KEYS[subscription.period])}</span>
          <span className='tabular-nums'>
            {t('Expires on {{date}} ({{count}} days left)', {
              date: formatDate(subscription.end_time, locale),
              count: subscription.days_left,
            })}
          </span>
        </div>
      </div>
      <QuotaWindows windows={subscription.windows} />
      <StatRow>
        <Stat
          label={t('Concurrent requests')}
          value={formatLimit(subscription.max_concurrency)}
        />
        <Stat
          label={t('Requests per minute')}
          value={formatLimit(subscription.rpm)}
        />
      </StatRow>
    </div>
  )
}
