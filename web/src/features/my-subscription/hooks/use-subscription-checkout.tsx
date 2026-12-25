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
import { useNavigate } from '@tanstack/react-router'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'

import { Sheet, SheetContent } from '@/components/ui/sheet'
import {
  publicPlansQueryOptions,
  type Plan,
  type PlanPeriod,
} from '@/features/plans'
import { useMediaQuery } from '@/hooks/use-media-query'

import { UpgradePanel } from '../components/upgrade-panel'
import type { CheckoutSearch } from '../lib/checkout-target'
import { getExhaustedWindow } from '../lib/quota-left'
import { getUpgradePlans } from '../lib/upgrade-plans'
import type { CreateOrderResult, SubscriptionOverview } from '../types'
import { useNow } from './use-now'

export type SubscriptionCheckout = {
  openNew: (plan: Plan, period: PlanPeriod) => void
  openRenew: () => void
  openConvert: () => void
  openUpgrade: () => void
  openVip: (period: PlanPeriod) => void
  /** Part of the page while the quota is used up, if the page has room. */
  dock: ReactNode
  /** Rendered once by the page that owns the checkout. */
  dialogs: ReactNode
}

/**
 * Every way to start a purchase in the console. Upgrades are paid in place,
 * everything else on the checkout page.
 */
export function useSubscriptionCheckout(options: {
  overview: SubscriptionOverview | undefined
  /** Set when the page shows `dock`. */
  canDock?: boolean
  /** A link that asks for an upgrade, and what to do once it is open. */
  link?: { search: CheckoutSearch; onHandled: () => void }
}): SubscriptionCheckout {
  const { overview, link } = options
  const navigate = useNavigate()
  const isPhone = useMediaQuery('(max-width: 639px)')
  const now = useNow()
  const plansQuery = useQuery(publicPlansQueryOptions)
  const [isSheetOpen, setIsSheetOpen] = useState(false)
  const [planId, setPlanId] = useState<number>()
  const [order, setOrder] = useState<CreateOrderResult>()

  const subscription = overview?.subscription ?? null
  const isExhausted = Boolean(
    subscription && getExhaustedWindow(subscription.windows, now)
  )
  // The upgrade refills the quota, but its confirmation has to stay readable.
  const isDocked =
    options.canDock === true && !isSheetOpen && (isExhausted || Boolean(order))

  const openFromLink = useEffectEvent(() => {
    if (link?.search.plan) setPlanId(link.search.plan)
    if (!isExhausted && subscription) setIsSheetOpen(true)
    link?.onHandled()
  })
  const isLinked = link?.search.action === 'upgrade'
  const isReady = Boolean(overview) && !plansQuery.isPending
  useEffect(() => {
    if (isLinked && isReady) openFromLink()
  }, [isLinked, isReady])

  const panel = overview && subscription && (
    <UpgradePanel
      overview={overview}
      subscription={subscription}
      plans={getUpgradePlans(plansQuery.data ?? [], subscription)}
      planId={planId}
      onPlanChange={setPlanId}
      order={order}
      onOrder={setOrder}
      onDone={() => {
        setIsSheetOpen(false)
        setOrder(undefined)
      }}
      isSheet={!isDocked}
    />
  )
  const goToCheckout = (search: CheckoutSearch) =>
    void navigate({ to: '/checkout', search })

  return {
    openNew: (plan, period) => goToCheckout({ plan: plan.id, period }),
    openRenew: () => goToCheckout({ action: 'renew' }),
    openConvert: () => goToCheckout({ action: 'convert' }),
    openUpgrade: () => setIsSheetOpen(true),
    openVip: (period) => goToCheckout({ action: 'vip', period }),
    dock: isDocked && plansQuery.data ? panel : null,
    dialogs: (
      <Sheet
        open={isSheetOpen}
        onOpenChange={setIsSheetOpen}
        onOpenChangeComplete={(open) => {
          if (!open && !options.canDock) setOrder(undefined)
        }}
      >
        <SheetContent
          side={isPhone ? 'bottom' : 'right'}
          className='max-sm:bg-raised gap-0 max-sm:max-h-[92svh] max-sm:rounded-t-xl sm:w-full sm:max-w-116'
        >
          {isSheetOpen && panel}
        </SheetContent>
      </Sheet>
    ),
  }
}
