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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import {
  DayRangeSwitch,
  QueryContent,
  type ReportDays,
} from '@/features/subscriptions/admin-ui'

import { getAnalyticsReport } from './api'
import { ConclusionsSection } from './components/conclusions-section'
import { ExpirySection } from './components/expiry-section'
import { GrowthSection } from './components/growth-section'
import { RevenueSection } from './components/revenue-section'

/** Growth, expiry and revenue, with what the rules conclude from them on top. */
export function SubscriptionAnalytics() {
  const { t } = useTranslation()
  const [days, setDays] = useState<ReportDays>(30)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['subscription-analytics', days],
    queryFn: () => getAnalyticsReport(days),
    placeholderData: (previous) => previous,
  })

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>
        {t('Subscription analytics')}
      </SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <DayRangeSwitch value={days} onChange={setDays} />
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        <QueryContent query={query} className='space-y-14 pb-10'>
          {(report) => (
            <>
              <ConclusionsSection conclusions={report.conclusions ?? []} />
              <GrowthSection growth={report.growth} />
              <RevenueSection revenue={report.revenue} />
              <ExpirySection expiry={report.expiry} />
            </>
          )}
        </QueryContent>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
