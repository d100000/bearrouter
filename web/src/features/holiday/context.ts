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
import { createContext, useContext } from 'react'

import { HolidayTargets } from './lib/targets'
import type { HolidayAmount, HolidayPart, HolidayThemeId } from './types'

/** The decoration of one page. */
export type HolidayScene = {
  /** Null for the standard style. */
  theme: HolidayThemeId | null
  /** The theme is about to change: its pictures fade out. */
  leaving: boolean
  amount: HolidayAmount
  parts: HolidayPart[]
  /** The bear and its disc wear the colours of the holiday. */
  dust: boolean
  /** The wish of the holiday is written below the site name. */
  greeting: boolean
  /** When the holiday is over, in milliseconds; null when that is not known. */
  endsAt: number | null
  targets: HolidayTargets
}

export const HolidayContext = createContext<HolidayScene>({
  theme: null,
  leaving: false,
  amount: 'normal',
  parts: [],
  dust: false,
  greeting: false,
  endsAt: null,
  targets: new HolidayTargets(),
})

export function useHolidayScene(): HolidayScene {
  return useContext(HolidayContext)
}
