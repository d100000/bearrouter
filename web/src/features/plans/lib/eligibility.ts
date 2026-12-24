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
import type { SubscriptionBadgeKind } from '../components/subscription-badge'

/** What `/api/pricing` says about a model and the plans. */
export type ModelSubscription = {
  eligible: boolean
  plan_ids?: number[] | null
}

/** The signed-in user's plan, as `/api/pricing` carries it. */
export type OwnSubscription = {
  plan_id: number
  level_rank: number
  models?: string[] | null
}

/** Whether at least one plan covers the model; otherwise it uses the balance. */
export function isPlanEligible(
  subscription: ModelSubscription | null | undefined
): boolean {
  return Boolean(
    subscription?.eligible && (subscription.plan_ids?.length ?? 0) > 0
  )
}

/** The badge that tells this visitor how the model is paid for. */
export function getSubscriptionBadgeKind(
  modelName: string,
  subscription: ModelSubscription | null | undefined,
  own: OwnSubscription | null | undefined
): SubscriptionBadgeKind {
  if (own?.models?.includes(modelName)) return 'mine'
  if (!isPlanEligible(subscription)) return 'balance'
  return own ? 'upgrade' : 'eligible'
}
