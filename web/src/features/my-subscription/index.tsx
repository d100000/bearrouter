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
import { cn } from '@/lib/utils'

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
    canDock: props.tab === 'plan',
    link: { search: props.search, onHandled: props.onSearchHandled },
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
              isUpgradeShown={Boolean(checkout.dock)}
            />
          )}
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <div
            className={cn(
              'mx-auto w-full max-w-320',
              checkout.dock &&
                'grid gap-9 xl:grid-cols-[minmax(0,1fr)_27rem] xl:items-start xl:gap-12'
            )}
          >
            {checkout.dock && (
              <aside
                aria-label={t('Upgrade plan')}
                className='bg-raised border-line-strong flex min-w-0 flex-col overflow-hidden rounded-xl border xl:sticky xl:top-0 xl:order-last xl:max-h-[calc(100svh-12rem)]'
              >
                {checkout.dock}
              </aside>
            )}
            <Tabs
              value={props.tab}
              onValueChange={(value) =>
                props.onTabChange(value as SubscriptionTab)
              }
              className='min-w-0 gap-9'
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
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>
      {checkout.dialogs}
    </>
  )
}
