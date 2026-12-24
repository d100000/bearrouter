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

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { subscriptionOverviewQueryOptions } from '@/features/my-subscription/api'
import {
  useSubscriptionCheckout,
  type SubscriptionCheckout,
} from '@/features/my-subscription/hooks/use-subscription-checkout'

import { useOnboardingFlags } from '../../hooks/use-onboarding-flags'
import { getOverviewState, type OverviewState } from '../../lib/overview-state'
import { ActiveOverview } from './active-overview'
import { OnboardingSteps } from './onboarding-steps'

const FIRST_REQUEST_POLL_MS = 10_000
const NO_CHECKOUT_LINK = {}

/** The console home of a normal user, by how far they have come. */
export function UserOverview() {
  const { t } = useTranslation()
  const { flags, setFlag } = useOnboardingFlags()
  const query = useQuery({
    ...subscriptionOverviewQueryOptions,
    // While the first request is awaited the page moves on by itself.
    refetchInterval: ({ state }) =>
      state.data && !state.data.onboarding.has_request
        ? FIRST_REQUEST_POLL_MS
        : false,
  })
  const overview = query.data
  const checkout = useSubscriptionCheckout({
    overview,
    search: NO_CHECKOUT_LINK,
    onSearchHandled: () => undefined,
  })
  const state = overview && getOverviewState(overview, flags)

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Title>{t('Overview')}</SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          {state?.mode === 'active' && (
            <OverviewActions state={state} checkout={checkout} />
          )}
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div className='mx-auto w-full max-w-320 pb-9'>
            {query.isPending && <Skeleton className='h-96 w-full' />}
            {query.isError && !overview && (
              <ErrorState
                title={t('Your overview could not be loaded')}
                onRetry={() => void query.refetch()}
              />
            )}
            {overview && state?.mode === 'onboarding' && (
              <OnboardingSteps
                current={state.current}
                overview={overview}
                checkout={checkout}
                setFlag={setFlag}
              />
            )}
            {overview && state?.mode === 'active' && (
              <ActiveOverview overview={overview} />
            )}
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      {checkout.dialogs}
    </>
  )
}

/** Nothing most of the time: a button only when the user should act. */
function OverviewActions(props: {
  state: Extract<OverviewState, { mode: 'active' }>
  checkout: SubscriptionCheckout
}) {
  const { t } = useTranslation()
  const { state, checkout } = props

  if (state.canChoosePlan) {
    return (
      <Button nativeButton={false} render={<Link to='/subscription' />}>
        {t('Choose a plan')}
      </Button>
    )
  }
  return (
    <>
      {state.needsUpgrade && (
        <Button
          variant={state.needsRenewal ? 'outline' : 'default'}
          onClick={checkout.openUpgrade}
        >
          {t('Upgrade')}
        </Button>
      )}
      {state.needsRenewal && (
        <Button onClick={checkout.openRenew}>{t('Renew')}</Button>
      )}
    </>
  )
}
