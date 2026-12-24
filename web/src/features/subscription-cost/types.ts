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

export type CostPart = { id: number; name: string; cost: number; share: number }

export type PlanMargin = {
  plan_id: number
  title: string
  period: PlanPeriod
  revenue: number
  cost: number
  commission: number
  margin: number
  margin_rate: number
}

/** The cost board. Amounts are US dollars; shares and rates are 0 to 1. */
export type CostReport = {
  scale: {
    active_subscriptions: number
    /** Monthly recurring revenue. */
    mrr: number
    plans:
      | { plan_id: number; title: string; active: number; share: number }[]
      | null
  }
  cost: {
    total: number
    per_user: number
    /** Requests of channels without a cost price; not part of the total. */
    unknown_requests: number
    by_plan: CostPart[] | null
    by_model: CostPart[] | null
    by_channel: CostPart[] | null
    trend: { day: string; cost: number; revenue: number }[] | null
  }
  margin: {
    revenue: number
    cost: number
    commission: number
    margin: number
    margin_rate: number
    plans: PlanMargin[] | null
    wallet: { revenue: number; cost: number; margin: number }
    vip: { revenue: number; fee: number; cost: number; margin: number }
  }
  utilization: {
    buckets: { label: string; users: number }[] | null
    hit_5h: number
    hit_week: number
    hit_month: number
  }
  risk: {
    loss_users:
      | {
          user_id: number
          username: string
          plan_title: string
          paid: number
          cost: number
          loss: number
        }[]
      | null
    loss_plans: { plan_id: number; title: string; margin: number }[] | null
    top_channel: { name: string; share: number } | null
    rate_limited_users:
      | { user_id: number; username: string; count: number }[]
      | null
  }
}
