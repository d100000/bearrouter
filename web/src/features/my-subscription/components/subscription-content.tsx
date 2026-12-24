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
import { useTranslation } from 'react-i18next'

import type { PlanPeriod } from '@/features/plans'

import type { SubscriptionCheckout } from '../hooks/use-subscription-checkout'
import type { SubscriptionOverview } from '../types'
import { BalanceUsageSection } from './balance-usage-section'
import { CurrentPlan } from './current-plan'
import { PlanChooser } from './plan-chooser'
import { PlanModels } from './plan-models'
import { Section } from './stat'
import { UsageByDay } from './usage-by-day'
import { VipSection } from './vip-section'

export function SubscriptionContent(props: {
  overview: SubscriptionOverview
  checkout: SubscriptionCheckout
  /** Billing period to start the plan cards with. */
  period?: PlanPeriod
}) {
  const { t } = useTranslation()
  const { overview, checkout } = props
  const { subscription } = overview

  return (
    <div className='flex flex-col gap-15 pb-9'>
      {subscription ? (
        <>
          <CurrentPlan subscription={subscription} />
          <PlanModels subscription={subscription} />
          <Section
            title={t('Usage by day')}
            description={t(
              'Violet is paid by your subscription quota, amber by your balance.'
            )}
          >
            <UsageByDay withTable />
          </Section>
        </>
      ) : (
        <Section
          title={t('Choose a plan')}
          description={t(
            'A plan includes a quota that refills on its own. Subscriptions cannot be refunded or downgraded.'
          )}
        >
          <PlanChooser checkout={checkout} period={props.period} />
        </Section>
      )}
      <BalanceUsageSection usage={overview.balance_usage} />
      {(overview.vip.available || overview.vip.active) && (
        <VipSection onBuy={checkout.openVip} />
      )}
    </div>
  )
}
