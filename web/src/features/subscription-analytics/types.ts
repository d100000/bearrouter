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
import type { PlanPeriod } from '@/features/plans'

export type GrowthCounts = {
  new: number
  renew: number
  upgrade: number
  convert: number
  /** Subscriptions that ended without a renewal. */
  churn: number
}

export type ConclusionLevel = 'critical' | 'warning' | 'info' | 'good'

/** A finding of the server's rules; the page words it from `code` and `params`. */
export type Conclusion = {
  level: ConclusionLevel
  code: string
  params: Record<string, string | number> | null
}

/** The analytics report. Amounts are US dollars; shares are 0 to 1. */
export type AnalyticsReport = {
  growth: GrowthCounts & {
    trend: (GrowthCounts & { day: string })[] | null
    plans: { plan_id: number; title: string; net: number }[] | null
  }
  expiry: {
    in_7_days: number
    in_30_days: number
    renewal_rate: number
    users:
      | {
          user_id: number
          username: string
          plan_title: string
          end_time: number
          days_left: number
        }[]
      | null
  }
  revenue: {
    total: number
    margin: number
    per_user: number
    trend: { day: string; revenue: number; margin: number }[] | null
    periods: { period: PlanPeriod; revenue: number; share: number }[] | null
  }
  conclusions: Conclusion[] | null
}
