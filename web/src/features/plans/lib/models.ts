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
import type { PublicPlan } from '../types'

/** Every model of the plans, each once. */
export function getAllModels(plans: readonly PublicPlan[]): string[] {
  return [...new Set(plans.flatMap((item) => item.models))]
}

/** Whether a dearer plan adds no model. */
export function haveSameModels(plans: readonly PublicPlan[]): boolean {
  const { length } = getAllModels(plans)
  return plans.every((item) => new Set(item.models).size === length)
}
