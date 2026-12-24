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

import { getCostReport } from './api'
import { CostSection } from './components/cost-section'
import { MarginSection } from './components/margin-section'
import { RiskSection } from './components/risk-section'
import { ScaleSection } from './components/scale-section'
import { UtilizationSection } from './components/utilization-section'

/** Which plan earns, which loses, and where the risk is. */
export function SubscriptionCost() {
  const { t } = useTranslation()
  const [days, setDays] = useState<ReportDays>(30)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['subscription-cost', days],
    queryFn: () => getCostReport(days),
    placeholderData: (previous) => previous,
  })

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Cost board')}</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <DayRangeSwitch value={days} onChange={setDays} />
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        <QueryContent query={query} className='space-y-14 pb-10'>
          {(report) => (
            <>
              <ScaleSection report={report} />
              <CostSection cost={report.cost} />
              <MarginSection margin={report.margin} />
              <UtilizationSection utilization={report.utilization} />
              <RiskSection risk={report.risk} />
            </>
          )}
        </QueryContent>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
