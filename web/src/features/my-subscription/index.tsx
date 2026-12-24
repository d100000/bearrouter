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

import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { subscriptionOverviewQueryOptions } from './api'
import { OrderHistory } from './components/order-history'
import { SubscriptionActions } from './components/subscription-actions'
import { SubscriptionContent } from './components/subscription-content'
import { useSubscriptionCheckout } from './hooks/use-subscription-checkout'
import type { CheckoutSearch } from './lib/checkout-target'

export type SubscriptionTab = 'plan' | 'orders'

export type MySubscriptionProps = {
  search: CheckoutSearch
  /** Removes the purchase from the URL once it has been opened. */
  onSearchHandled: () => void
  tab: SubscriptionTab
  onTabChange: (tab: SubscriptionTab) => void
}

export function MySubscriptionPage(props: MySubscriptionProps) {
  const { t } = useTranslation()
  const query = useQuery(subscriptionOverviewQueryOptions)
  const overview = query.data
  const checkout = useSubscriptionCheckout({
    overview,
    search: props.search,
    onSearchHandled: props.onSearchHandled,
  })

  return (
    <>
      <SectionPageLayout stackActionsOnMobile>
        <SectionPageLayout.Title>{t('Subscription')}</SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          {overview?.subscription && (
            <SubscriptionActions
              subscription={overview.subscription}
              checkout={checkout}
            />
          )}
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <Tabs
            value={props.tab}
            onValueChange={(value) =>
              props.onTabChange(value as SubscriptionTab)
            }
            className='mx-auto w-full max-w-320 gap-9'
          >
            <TabsList variant='line'>
              <TabsTrigger value='plan'>{t('My plan')}</TabsTrigger>
              <TabsTrigger value='orders'>{t('Order History')}</TabsTrigger>
            </TabsList>
            <TabsContent value='plan'>
              {query.isPending && <Skeleton className='h-96 w-full' />}
              {query.isError && !overview && (
                <ErrorState
                  title={t('Your subscription could not be loaded')}
                  onRetry={() => void query.refetch()}
                />
              )}
              {overview && (
                <SubscriptionContent
                  overview={overview}
                  checkout={checkout}
                  period={props.search.period}
                />
              )}
            </TabsContent>
            <TabsContent value='orders'>
              <OrderHistory />
            </TabsContent>
          </Tabs>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      {checkout.dialogs}
    </>
  )
}
