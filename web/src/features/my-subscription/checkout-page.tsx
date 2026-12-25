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
import { Link, Navigate, useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { publicPlansQueryOptions } from '@/features/plans'
import { useAuthStore } from '@/stores/auth-store'

import { subscriptionOverviewQueryOptions, vipQueryOptions } from './api'
import { CheckoutOrder } from './components/checkout-order'
import { CheckoutPurchase } from './components/checkout-purchase'
import { useDisplayLocale } from './hooks/use-display-locale'
import {
  resolveCheckoutTarget,
  type CheckoutSearch,
} from './lib/checkout-target'
import { getPlanOffer, getVipOffer } from './lib/offer'
import type { CheckoutTarget, CreateOrderResult } from './types'

type CheckoutPageProps = {
  search: CheckoutSearch
  /** Resolves once the address has changed. */
  onSearchChange: (search: CheckoutSearch) => Promise<void>
}

/** The only place money is spent on a plan or VIP, apart from upgrades. */
export function CheckoutPage(props: CheckoutPageProps) {
  const { search } = props
  const isGuest = !useAuthStore((state) => state.auth.user)
  const router = useRouter()
  const plansQuery = useQuery(publicPlansQueryOptions)
  const [placed, setPlaced] = useState<CreateOrderResult>()

  if (isGuest && (search.order || (search.action && !search.plan))) {
    // Not the current address: it changes while leaving, which would start the
    // redirect over and over again.
    const redirect = router.buildLocation({ to: '/checkout', search }).href
    return <Navigate to='/sign-in' search={{ redirect }} replace />
  }
  if (search.order) {
    return (
      <CheckoutOrder
        tradeNo={search.order}
        placed={placed?.trade_no === search.order ? placed : undefined}
        plans={plansQuery.data ?? []}
        onSearchChange={(next) => void props.onSearchChange(next)}
      />
    )
  }
  if (!search.plan && !search.action) return <Navigate to='/plans' replace />

  return (
    <NewPurchase
      {...props}
      isGuest={isGuest}
      onOrder={async (result) => {
        setPlaced(result)
        await props.onSearchChange({ ...search, order: result.trade_no })
      }}
    />
  )
}

/** Finds out what the link means for this user before showing a price. */
function NewPurchase(
  props: CheckoutPageProps & {
    isGuest: boolean
    onOrder: (result: CreateOrderResult) => Promise<void>
  }
) {
  const { t } = useTranslation()
  const { language } = useDisplayLocale()
  const { search, isGuest } = props
  const isVip = search.action === 'vip'
  const plansQuery = useQuery(publicPlansQueryOptions)
  const overviewQuery = useQuery({
    ...subscriptionOverviewQueryOptions,
    enabled: !isGuest,
  })
  const vipQuery = useQuery({ ...vipQueryOptions, enabled: isVip && !isGuest })
  const needed = [
    plansQuery,
    ...(isGuest ? [] : [overviewQuery]),
    ...(isVip && !isGuest ? [vipQuery] : []),
  ]
  const failed = needed.filter((query) => query.isError && !query.data)

  if (failed.length > 0) {
    return (
      <ErrorState
        className='min-h-svh'
        onRetry={() => failed.forEach((query) => void query.refetch())}
      />
    )
  }
  if (needed.some((query) => !query.data)) {
    return (
      <div
        role='status'
        aria-label={t('Loading...')}
        className='grid min-h-svh gap-9 p-9 md:grid-cols-2'
      >
        <Skeleton className='h-60 md:h-full' />
        <Skeleton className='h-full' />
      </div>
    )
  }

  const plans = plansQuery.data ?? []
  const subscription = overviewQuery.data?.subscription
  let target: CheckoutTarget | undefined
  if (overviewQuery.data) {
    target = resolveCheckoutTarget(search, overviewQuery.data)
  } else if (search.plan) {
    target = {
      action: 'new',
      plan_id: search.plan,
      period: search.period ?? 'month',
    }
  }

  // Upgrades are paid in the console, next to the quota they are about.
  if (target?.action === 'upgrade' || search.action === 'upgrade') {
    return (
      <Navigate
        to='/subscription'
        search={{ action: 'upgrade', plan: target?.plan_id }}
        replace
      />
    )
  }
  const offer =
    target &&
    (target.action === 'vip' && vipQuery.data
      ? getVipOffer({
          vip: vipQuery.data,
          language,
          fallbackTitle: t('VIP'),
        })
      : getPlanOffer({
          plans,
          planId: target.plan_id ?? 0,
          subscription,
          language,
        }))
  const [firstOption] = offer?.options ?? []
  if (!target || !offer || !firstOption) {
    return (
      <EmptyState
        className='min-h-svh'
        title={t('This purchase is not available')}
        action={
          <Button
            nativeButton={false}
            render={<Link to={subscription ? '/subscription' : '/plans'} />}
          >
            {subscription ? t('My plan') : t('Choose a plan')}
          </Button>
        }
      />
    )
  }
  const isOffered = offer.options.some(
    (option) => option.period === target.period
  )

  return (
    <CheckoutPurchase
      offer={offer}
      target={isOffered ? target : { ...target, period: firstOption.period }}
      isGuest={isGuest}
      plans={target.action === 'new' ? plans : []}
      onSearchChange={(next) => void props.onSearchChange(next)}
      onOrder={props.onOrder}
    />
  )
}
