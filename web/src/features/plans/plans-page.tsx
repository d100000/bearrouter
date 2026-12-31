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

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { PublicLayout } from '@/components/layout'
import { Footer } from '@/components/layout/components/footer'
import { Skeleton } from '@/components/ui/skeleton'
import { usePricingData } from '@/features/pricing/hooks/use-pricing-data'
import { useAuthStore } from '@/stores/auth-store'

import { publicPlansQueryOptions } from './api'
import { PlansView, type PlansSearch } from './components/plans-view'

export type { PlansSearch }

export function PlansPage(props: {
  /** The choice lives in the address, so going back from the checkout keeps it. */
  search: PlansSearch
  onSearchChange: (search: PlansSearch) => void
}) {
  const { t } = useTranslation()
  const signedIn = useAuthStore((state) => Boolean(state.auth.user))
  const plansQuery = useQuery(publicPlansQueryOptions)
  // The model list also says which plan the signed-in user holds.
  const { ownSubscription } = usePricingData()
  const plans = plansQuery.data ?? []

  return (
    <PublicLayout showMainContainer={false}>
      <main className='mx-auto w-full max-w-7xl px-4 pt-[calc(var(--public-header-height)+1.5rem)] pb-24 md:px-9'>
        {plansQuery.isPending && (
          <div
            role='status'
            aria-label={t('Loading...')}
            className='flex flex-col items-center gap-6'
          >
            <Skeleton className='h-10 w-64' />
            <Skeleton className='h-80 w-full max-w-3xl' />
          </div>
        )}
        {plansQuery.isError && (
          <ErrorState onRetry={() => void plansQuery.refetch()} />
        )}
        {plansQuery.isSuccess && plans.length === 0 && (
          <EmptyState
            title={t('No plans on sale yet')}
            description={t('You can already use every model on your balance.')}
          />
        )}
        {plans.length > 0 && (
          <PlansView
            plans={plans}
            value={props.search}
            onChange={props.onSearchChange}
            currentPlanId={signedIn ? ownSubscription?.plan_id : undefined}
            currentRank={signedIn ? ownSubscription?.level_rank : undefined}
          />
        )}
      </main>
      {/* The payment bar at the lower edge must not cover the last lines. */}
      <div className={plans.length > 0 ? 'pb-20' : undefined}>
        <Footer />
      </div>
    </PublicLayout>
  )
}
