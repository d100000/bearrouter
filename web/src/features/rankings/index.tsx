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
import { useNavigate, useSearch } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { PublicLayout } from '@/components/layout'
import { Footer } from '@/components/layout/components/footer'
import { PageTransition } from '@/components/page-transition'
import { Skeleton } from '@/components/ui/skeleton'

import {
  MarketShareSection,
  ModelsSection,
  PulseSection,
  RankingsHero,
} from './components'
import { useRankings } from './hooks/use-rankings'
import type { RankingPeriod } from './types'

const VALID_PERIODS: RankingPeriod[] = ['today', 'week', 'month', 'year']

export function Rankings() {
  const { t } = useTranslation()
  const search = useSearch({ from: '/rankings/' })
  const navigate = useNavigate()

  const period: RankingPeriod = VALID_PERIODS.includes(
    search.period as RankingPeriod
  )
    ? (search.period as RankingPeriod)
    : 'week'

  const rankingsQuery = useRankings(period)
  const snapshot = rankingsQuery.data?.data

  const handlePeriodChange = (next: RankingPeriod) => {
    navigate({
      to: '/rankings',
      search: (prev) => ({ ...prev, period: next }),
    })
  }

  let content = <RankingsLoading />
  if (!rankingsQuery.isLoading) {
    if (snapshot) {
      content = (
        <>
          <ModelsSection
            history={snapshot.models_history}
            rows={snapshot.models}
            period={period}
          />
          {snapshot.models.length > 0 && (
            <>
              <MarketShareSection
                history={snapshot.vendor_share_history}
                rows={snapshot.vendors}
                period={period}
              />
              <PulseSection
                movers={snapshot.top_movers}
                droppers={snapshot.top_droppers}
              />
            </>
          )}
        </>
      )
    } else {
      content = (
        <ErrorState
          title={t('Unable to load rankings')}
          description={
            rankingsQuery.error instanceof Error
              ? rankingsQuery.error.message
              : t('Unable to load rankings data')
          }
          onRetry={() => void rankingsQuery.refetch()}
        />
      )
    }
  }

  return (
    <PublicLayout showMainContainer={false}>
      <PageTransition className='mx-auto flex w-full max-w-7xl flex-col gap-15 px-4 pt-[calc(var(--public-header-height)+3.75rem)] pb-24 md:px-9'>
        <RankingsHero
          period={period}
          onPeriodChange={handlePeriodChange}
          includesSample={rankingsQuery.data?.includes_sample === true}
        />
        {content}
      </PageTransition>
      <Footer />
    </PublicLayout>
  )
}

function RankingsLoading() {
  const { t } = useTranslation()
  return (
    <div role='status' aria-label={t('Loading...')} className='space-y-6'>
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className='h-18 w-full' />
      ))}
    </div>
  )
}
