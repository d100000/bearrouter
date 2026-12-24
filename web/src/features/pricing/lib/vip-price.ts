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
import type { PricingModel } from '../types'

/**
 * The model as a VIP pays for it: every group ratio scaled by the discount, so
 * the usual price code shows the reduced price. Null without a discount.
 */
export function withVipDiscount(model: PricingModel): PricingModel | null {
  const discount = model.vip_ratio
  if (discount === undefined || !(discount >= 0 && discount < 1)) return null

  const groups = model.enable_groups?.length ? model.enable_groups : ['default']
  return {
    ...model,
    enable_groups: groups,
    group_ratio: Object.fromEntries(
      groups.map((group) => [
        group,
        (model.group_ratio?.[group] ?? 1) * discount,
      ])
    ),
  }
}
