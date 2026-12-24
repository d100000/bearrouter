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

import { Dialog } from '@/components/dialog'
import { PlanCards, type Plan, type PublicPlan } from '@/features/plans'

import type { MySubscription } from '../types'

export function UpgradeDialog(props: {
  open: boolean
  onOpenChange: (open: boolean) => void
  plans: PublicPlan[]
  subscription: MySubscription
  onSelect: (plan: Plan) => void
}) {
  const { t } = useTranslation()

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Upgrade plan')}
      description={t(
        'You pay the difference for the periods you have left. The expiry date stays the same.'
      )}
      contentClassName='sm:max-w-280'
      bodyClassName='pt-6'
    >
      {props.plans.length === 0 && (
        <p className='text-muted-foreground text-sm'>
          {t('No higher plan is sold for your billing period.')}
        </p>
      )}
      <PlanCards
        plans={props.plans}
        currentRank={props.subscription.plan.level_rank}
        period={props.subscription.period}
        onSelect={(plan) => props.onSelect(plan)}
        actionLabel={() => t('Upgrade')}
        compact
      />
    </Dialog>
  )
}
