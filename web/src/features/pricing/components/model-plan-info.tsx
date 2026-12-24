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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import {
  getSubscriptionBadgeKind,
  localizedField,
  SubscriptionBadge,
  type OwnSubscription,
  type PlanSummary,
} from '@/features/plans'

import type { PricingModel } from '../types'

/** How the model is paid for and which plans include it. */
export function ModelPlanInfo(props: {
  model: PricingModel
  plans: PlanSummary[]
  ownSubscription?: OwnSubscription | null
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const kind = getSubscriptionBadgeKind(
    props.model.model_name,
    props.model.subscription,
    props.ownSubscription
  )
  const planIds = new Set(props.model.subscription?.plan_ids)
  const planNames = props.plans
    .filter((plan) => planIds.has(plan.id))
    .sort((a, b) => a.level_rank - b.level_rank)
    .map((plan) => localizedField(plan, 'title', language))

  return (
    <div className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs'>
      <SubscriptionBadge kind={kind} />
      {kind !== 'balance' && planNames.length > 0 && (
        <span className='text-muted-foreground min-w-0 break-words whitespace-normal'>
          {planNames.join(' · ')}
        </span>
      )}
      {kind === 'upgrade' && (
        <Link
          to='/plans'
          className='text-warning relative underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 hover:underline'
        >
          {t('Upgrade')}
        </Link>
      )}
    </div>
  )
}
