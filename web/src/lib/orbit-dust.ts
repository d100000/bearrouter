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
import type { HolidayThemeId } from '@/features/holiday/types'

const AMBER = '255 168 20'
const YELLOW = '255 209 51'
const ORANGE = '255 107 15'
const RED = '255 51 38'
const PINK = '255 115 179'
const VIOLET = '143 77 255'
const TEAL = '26 184 140'
const GREEN = '31 179 102'
const WHITE = '242 240 255'

/** What a holiday scatters over the disc; one named twice is more common. */
export const ORBIT_DUST: Record<HolidayThemeId, string[]> = {
  christmas: [WHITE, WHITE, '204 224 255'],
  newyear: [AMBER, VIOLET, WHITE, PINK],
  lunar: [RED, RED, '255 153 140'],
  valentine: [PINK, RED, '255 191 217'],
  eid: [YELLOW, AMBER, TEAL],
  easter: [GREEN, TEAL, PINK, YELLOW],
  midautumn: [AMBER, YELLOW],
  halloween: [ORANGE, VIOLET],
  diwali: [ORANGE, AMBER, YELLOW],
  thanksgiving: [ORANGE, RED, AMBER],
}
