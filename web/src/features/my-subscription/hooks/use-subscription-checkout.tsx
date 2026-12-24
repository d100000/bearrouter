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
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import {
  getAvailablePeriods,
  localizedField,
  publicPlansQueryOptions,
  type Plan,
  type PlanPeriod,
} from '@/features/plans'

import { vipQueryOptions } from '../api'
import { CheckoutDialog } from '../components/checkout-dialog'
import { UpgradeDialog } from '../components/upgrade-dialog'
import {
  resolveCheckoutTarget,
  type CheckoutSearch,
} from '../lib/checkout-target'
import { getUpgradePlans } from '../lib/upgrade-plans'
import { getVipPeriods } from '../lib/vip-prices'
import type { CheckoutTarget, SubscriptionOverview } from '../types'
import { useDisplayLocale } from './use-display-locale'

export type SubscriptionCheckout = {
  openNew: (plan: Plan, period: PlanPeriod) => void
  openRenew: () => void
  openConvert: () => void
  openUpgrade: () => void
  openVip: (period: PlanPeriod) => void
  /** Rendered once by the page that owns the checkout. */
  dialogs: ReactNode
}

/** Every way to start a purchase, from a button or from a link. */
export function useSubscriptionCheckout(options: {
  overview: SubscriptionOverview | undefined
  search: CheckoutSearch
  onSearchHandled: () => void
}): SubscriptionCheckout {
  const { t } = useTranslation()
  const { language } = useDisplayLocale()
  const { overview, search } = options
  const subscription = overview?.subscription ?? null
  const plansQuery = useQuery(publicPlansQueryOptions)
  const vipQuery = useQuery({
    ...vipQueryOptions,
    enabled: overview?.vip.available === true,
  })
  const [target, setTarget] = useState<CheckoutTarget | null>(null)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [upgradeOpen, setUpgradeOpen] = useState(false)

  const plans = plansQuery.data ?? []
  const upgradePlans = subscription ? getUpgradePlans(plans, subscription) : []

  const open = (next: CheckoutTarget) => {
    setTarget(next)
    setUpgradeOpen(false)
    setCheckoutOpen(true)
  }
  const openFromAction = (action: CheckoutSearch['action']) => {
    const next = overview && resolveCheckoutTarget({ action }, overview)
    if (next) open(next)
  }
  const upgradeTo = (plan: Plan) => {
    if (!subscription) return
    open({ action: 'upgrade', plan_id: plan.id, period: subscription.period })
  }
  const openUpgrade = () => {
    // With one higher plan there is nothing to compare.
    if (upgradePlans.length === 1) upgradeTo(upgradePlans[0].plan)
    else setUpgradeOpen(true)
  }

  const openFromLink = useEffectEvent(() => {
    if (!overview) return
    const linked = resolveCheckoutTarget(search, overview)
    if (linked) open(linked)
    else if (search.action === 'upgrade' && subscription?.can_upgrade) {
      openUpgrade()
    }
    options.onSearchHandled()
  })
  const isLinked = Boolean(search.plan || search.action)
  const isReady = Boolean(overview) && !plansQuery.isPending
  useEffect(() => {
    if (isLinked && isReady) openFromLink()
  }, [isLinked, isReady])

  const targetPlan = plans.find(
    (item) => item.plan.id === target?.plan_id
  )?.plan
  let subject = ''
  let periods: readonly PlanPeriod[] = []
  if (target?.action === 'vip') {
    subject = localizedField(vipQuery.data, 'name', language) || t('VIP')
    periods = vipQuery.data ? getVipPeriods(vipQuery.data) : []
  } else {
    subject = localizedField(
      targetPlan ?? subscription?.plan,
      'title',
      language
    )
    if (target?.action === 'convert') {
      periods = subscription?.convert_periods ?? []
    } else if (target?.action === 'new' && targetPlan) {
      periods = getAvailablePeriods([targetPlan])
    }
  }

  return {
    openNew: (plan, period) =>
      open({ action: 'new', plan_id: plan.id, period }),
    openRenew: () => openFromAction('renew'),
    openConvert: () => openFromAction('convert'),
    openUpgrade,
    openVip: (period) => open({ action: 'vip', period }),
    dialogs: (
      <>
        {subscription && (
          <UpgradeDialog
            open={upgradeOpen}
            onOpenChange={setUpgradeOpen}
            plans={upgradePlans}
            subscription={subscription}
            onSelect={upgradeTo}
          />
        )}
        {target && (
          <CheckoutDialog
            open={checkoutOpen}
            onOpenChange={setCheckoutOpen}
            target={target}
            subject={subject}
            periods={periods}
          />
        )}
      </>
    ),
  }
}
