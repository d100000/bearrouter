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
import { useMediaQuery } from '@/hooks/use-media-query'
import { useAuthStore } from '@/stores/auth-store'

import { publicPlansQueryOptions } from './api'
import { PlansDesktop } from './components/plans-desktop'
import { PlansPhone } from './components/plans-phone'
import { getPlanChoice } from './lib/choice'
import type { PlanPeriod } from './types'

/** The choice lives in the address, so going back from the checkout keeps it. */
export type PlansSearch = { plan?: number; period?: PlanPeriod }

export function PlansPage(props: {
  search: PlansSearch
  onSearchChange: (search: PlansSearch) => void
}) {
  const { t } = useTranslation()
  const isPhone = useMediaQuery('(max-width: 767px)')
  const signedIn = useAuthStore((state) => Boolean(state.auth.user))
  const plansQuery = useQuery(publicPlansQueryOptions)
  // The model list also says which plan the signed-in user holds.
  const { ownSubscription } = usePricingData()
  const plans = plansQuery.data ?? []
  const current = {
    currentPlanId: signedIn ? ownSubscription?.plan_id : undefined,
    currentRank: signedIn ? ownSubscription?.level_rank : undefined,
  }
  const choice = getPlanChoice({
    plans,
    planId: props.search.plan,
    period: props.search.period,
    ...current,
  })
  const View = isPhone ? PlansPhone : PlansDesktop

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
        {plansQuery.isSuccess && !choice && (
          <EmptyState
            title={t('No plans on sale yet')}
            description={t('You can already use every model on your balance.')}
          />
        )}
        {choice && (
          <View
            plans={plans}
            choice={choice}
            currentPlanId={current.currentPlanId}
            onPlanChange={(plan) =>
              props.onSearchChange({ plan, period: choice.period })
            }
            onPeriodChange={(period) =>
              props.onSearchChange({ plan: choice.item.plan.id, period })
            }
          />
        )}
      </main>
      <Footer />
    </PublicLayout>
  )
}
