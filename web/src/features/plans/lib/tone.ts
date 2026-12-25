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

/** Colour of a plan by its place among the plans, from the lowest level up. */
export function getPlanToneClass(index: number, count: number): string {
  // The only plan is violet, like everything the site wants people to press.
  const tone = count === 1 ? 1 : index % 3
  return ['plan-tone-1', 'plan-tone-2', 'plan-tone-3'][tone]
}
