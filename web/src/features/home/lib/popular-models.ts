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
import type { PricingModel } from '@/features/pricing/types'

/**
 * The models the home page lists, from a list already in recommended order:
 * the first model of every vendor, then the rest in order, so that one vendor
 * with many models does not fill the list.
 */
export function pickPopularModels(
  ordered: readonly PricingModel[],
  count: number
): PricingModel[] {
  const vendors = new Set<string>()
  const first: PricingModel[] = []
  const rest: PricingModel[] = []
  for (const model of ordered) {
    const vendor = model.vendor_name ?? ''
    if (vendors.has(vendor)) {
      rest.push(model)
      continue
    }
    vendors.add(vendor)
    first.push(model)
  }
  return [...first, ...rest].slice(0, count)
}

/** How many vendors the models come from; models without one are left out. */
export function countVendors(models: readonly PricingModel[]): number {
  return new Set(models.map((model) => model.vendor_name).filter(Boolean)).size
}
