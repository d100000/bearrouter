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
import { PlanCards } from './components/plan-cards'
import { PlanCompareTable } from './components/plan-compare-table'
import { PlanModelList } from './components/plan-model-list'
import { useSelectPlan } from './hooks/use-select-plan'
import type { PlanPeriod } from './types'

export function PlansPage(props: {
  period: PlanPeriod
  onPeriodChange: (period: PlanPeriod) => void
}) {
  const { t } = useTranslation()
  const signedIn = useAuthStore((state) => Boolean(state.auth.user))
  const plansQuery = useQuery(publicPlansQueryOptions)
  // The model list also says which plan the signed-in user holds.
  const { ownSubscription } = usePricingData(signedIn)
  const selectPlan = useSelectPlan()
  const plans = plansQuery.data ?? []
  const shared = {
    plans,
    period: props.period,
    onPeriodChange: props.onPeriodChange,
    onSelect: selectPlan,
    currentPlanId: ownSubscription?.plan_id,
    currentRank: ownSubscription?.level_rank,
  }

  let content = (
    <>
      <PlanCompareTable {...shared} className='hidden md:flex' />
      <div className='flex flex-col gap-15 md:hidden'>
        <PlanCards {...shared} />
        <PlanModelList plans={plans} />
      </div>
      <p className='text-muted-foreground text-xs'>
        {t('Subscriptions cannot be downgraded or refunded.')}
      </p>
    </>
  )
  if (plansQuery.isPending) {
    content = (
      <div role='status' aria-label={t('Loading...')} className='grid gap-6'>
        <Skeleton className='h-10 w-64' />
        <Skeleton className='h-96 w-full' />
      </div>
    )
  } else if (plansQuery.isError) {
    content = <ErrorState onRetry={() => void plansQuery.refetch()} />
  } else if (plans.length === 0) {
    content = (
      <EmptyState
        title={t('No plans on sale yet')}
        description={t('You can already use every model on your balance.')}
      />
    )
  }

  return (
    <PublicLayout showMainContainer={false}>
      <main className='mx-auto flex w-full max-w-7xl flex-col gap-9 px-4 pt-[calc(var(--public-header-height)+3.75rem)] pb-24 md:px-9'>
        <header className='flex flex-col gap-4'>
          <h1 className='type-heading-lg'>{t('Subscription plans')}</h1>
          <p className='type-body max-w-160'>
            {t(
              'Pay a fixed price and use the included models within rolling quotas.'
            )}
          </p>
        </header>
        {content}
      </main>
      <Footer />
    </PublicLayout>
  )
}
