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
  LocalizedContent,
  PlanPeriod,
  PlanPeriodPrices,
} from '@/features/plans'

/** 0.8 charges 80% of the normal price, which is 20% off. */
export type VipDiscount = { model: string; ratio: number }

export type VipConfig = {
  enabled: boolean
  name: string
  description: string
  i18n: LocalizedContent | null
  period_prices: PlanPeriodPrices | null
  discounts: VipDiscount[] | null
}

/** A discount that sells a model below its upstream cost. */
export type VipCostWarning = VipDiscount & {
  /** Cost of the model as a share of its normal price. */
  cost_ratio: number
}

export type VipConfigResponse = VipConfig & {
  warnings: VipCostWarning[] | null
}

export type VipUser = {
  user_id: number
  username: string
  email: string
  start_time: number
  end_time: number
  active: boolean
  period: PlanPeriod | ''
  /** US dollars. */
  paid_total: number
  wallet_quota_30d: number
}

export type VipUserPage = {
  page: number
  page_size: number
  total: number
  items: VipUser[] | null
}
