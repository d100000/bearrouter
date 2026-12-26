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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { usageDaysQueryOptions } from '@/features/my-subscription/api'
import { QuotaWindows } from '@/features/my-subscription/components/quota-windows'
import {
  Section,
  Stat,
  StatRow,
} from '@/features/my-subscription/components/stat'
import { UsageByDay } from '@/features/my-subscription/components/usage-by-day'
import { useDisplayLocale } from '@/features/my-subscription/hooks/use-display-locale'
import { formatDate } from '@/features/my-subscription/lib/format'
import type { SubscriptionOverview } from '@/features/my-subscription/types'
import { formatQuotaAsMoney, localizedField } from '@/features/plans'

import { KeyAccess } from './key-access'

const USAGE_DAYS = 30

/** What a regular user checks: what is left, what today cost, until when. */
export function ActiveOverview(props: { overview: SubscriptionOverview }) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const { overview } = props
  const { subscription } = overview
  const usage = useQuery(usageDaysQueryOptions(USAGE_DAYS))
  const today = usage.data?.at(-1)
  const spentToday = today ? today.subscription_quota + today.wallet_quota : 0

  return (
    <div className='flex flex-col gap-9'>
      {subscription && <QuotaWindows windows={subscription.windows} />}
      <StatRow>
        <Stat
          label={t("Today's usage")}
          value={
            usage.isSuccess ? formatQuotaAsMoney(spentToday, { locale }) : '–'
          }
          hint={today && t('{{count}} requests', { count: today.requests })}
        />
        {subscription && (
          <>
            <Stat
              label={t('Plan')}
              value={localizedField(subscription.plan, 'title', language)}
            />
            <Stat
              label={t('Expires')}
              value={t('{{count}} days left', {
                count: subscription.days_left,
              })}
              hint={formatDate(subscription.end_time, locale)}
            />
          </>
        )}
        <Stat
          label={t('Balance')}
          value={formatQuotaAsMoney(overview.balance, { locale })}
          hint={
            <Button
              variant='link'
              className='h-auto p-0 text-xs'
              nativeButton={false}
              render={<Link to='/wallet' />}
            >
              {t('Top up')}
            </Button>
          }
        />
      </StatRow>
      <KeyAccess />
      <Section
        title={t('Usage in the last 30 days')}
        description={t(
          'Violet is paid by your subscription quota, amber by your balance.'
        )}
      >
        <UsageByDay />
      </Section>
    </div>
  )
}
