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
export { getPublicPlans, publicPlansQueryOptions } from './api'
export { PlanBadge } from './components/plan-badge'
export { PlanCards, type PlanCardsProps } from './components/plan-cards'
export { PlanPass, PlanPassFace } from './components/plan-pass'
export { PlanPattern } from './components/plan-pattern'
export { PlanPeriodSwitch } from './components/plan-period-switch'
export { PlanQuotaDeal } from './components/plan-quota-deal'
export { PlanSegments } from './components/plan-segments'
export { type PlansVariant } from './components/plans-desktop'
export { PlansView, type PlansSearch } from './components/plans-view'
export {
  SubscriptionBadge,
  type SubscriptionBadgeKind,
} from './components/subscription-badge'
export { useSelectPlan } from './hooks/use-select-plan'
export {
  getSubscriptionBadgeKind,
  isPlanEligible,
  type ModelSubscription,
  type OwnSubscription,
} from './lib/eligibility'
export {
  localizedField,
  pickLocalized,
  type LocalizedSource,
} from './lib/localized'
export {
  formatQuotaAsMoney,
  getAvailablePeriods,
  getBestQuotaSaving,
  getPeriodSaving,
  getPeriodSavingPercent,
  getPlanPrice,
  PLAN_PERIOD_LABEL_KEYS,
  PLAN_PERIOD_MONTHS,
  PLAN_PERIOD_UNIT_KEYS,
  PLAN_PERIODS,
} from './lib/pricing'
export { getPlanToneClass } from './lib/tone'
export type {
  LocalizedContent,
  Plan,
  PlanPeriod,
  PlanPeriodPrices,
  PlanPrice,
  PlanSummary,
  PublicPlan,
  SubscriptionWindow,
  SubscriptionWindowKey,
} from './types'
