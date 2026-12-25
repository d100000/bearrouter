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
import {
  isHolidayTheme,
  type HolidayStatus,
  type HolidayThemeId,
} from '../types'

/** The holiday part of the site status, or null without a usable one. */
export function readHolidayStatus(value: unknown): HolidayStatus | null {
  const status = value as Partial<HolidayStatus> | null | undefined
  if (
    !status ||
    !Array.isArray(status.themes) ||
    !Array.isArray(status.parts) ||
    !Array.isArray(status.areas)
  ) {
    return null
  }
  return status as HolidayStatus
}

/**
 * The theme at a time. A clock that runs behind the server's still gets the
 * first entry, and a theme this page does not know is the standard style.
 *
 * @param now Milliseconds since 1970.
 */
export function getThemeAt(
  status: HolidayStatus,
  now: number
): HolidayThemeId | null {
  const past = status.themes.filter((entry) => entry.at * 1000 <= now)
  const theme = status.themes[Math.max(0, past.length - 1)]?.theme
  return isHolidayTheme(theme) ? theme : null
}

/** When the next style begins, in milliseconds, or null when none is known. */
export function getNextChange(
  status: HolidayStatus,
  now: number
): number | null {
  const next = status.themes.find((entry) => entry.at * 1000 > now)
  return next ? next.at * 1000 : null
}
