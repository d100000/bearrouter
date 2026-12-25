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
import type {
  Plan,
  SubscriptionWindow,
  SubscriptionWindowKey,
} from '@/features/plans'

const PLAN_LIMITS: Record<
  SubscriptionWindowKey,
  'window_5h_quota' | 'window_week_quota' | 'window_month_quota'
> = {
  '5h': 'window_5h_quota',
  week: 'window_week_quota',
  month: 'window_month_quota',
}

/**
 * The used-up window that takes longest to refill, since requests are only
 * covered again once all of them have. Undefined while there is quota left.
 */
export function getExhaustedWindow(
  windows: SubscriptionWindow[],
  now: number
): SubscriptionWindow | undefined {
  return windows
    .filter(
      (window) =>
        window.limit > 0 && window.used >= window.limit && window.reset_at > now
    )
    .sort((a, b) => b.reset_at - a.reset_at)[0]
}

/**
 * Quota that can be used right after moving to a plan: what is used stays
 * used, so the tightest window decides. Null when nothing limits it.
 */
export function getQuotaAfterUpgrade(
  plan: Plan,
  windows: SubscriptionWindow[]
): number | null {
  const left = windows
    .filter((window) => plan[PLAN_LIMITS[window.key]] > 0)
    .map((window) => plan[PLAN_LIMITS[window.key]] - window.used)
  return left.length > 0 ? Math.max(0, Math.min(...left)) : null
}
