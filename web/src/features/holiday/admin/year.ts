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
import { HOLIDAY_THEME_IDS, type HolidayThemeId } from '../types'
import type { HolidayConfig, HolidaySlot, HolidayYear } from './api'
import { DAY_MS, parseWallClock } from './wall-clock'

/** A slot with its times as numbers. */
export type YearSlot = {
  theme: HolidayThemeId | null
  start: number
  end: number
}

export type Year = {
  now: number
  from: number
  to: number
  slots: YearSlot[]
  segments: YearSlot[]
}

export type ThemeState =
  | { kind: 'off' | 'live' | 'over' }
  /** Due now, but another style is shown. */
  | { kind: 'covered'; by: HolidayThemeId | null }
  /** Calendar days from today; 0 is later today. */
  | { kind: 'coming'; days: number }

export type ThemeRow = {
  theme: HolidayThemeId
  /** The slot that runs or comes next. */
  slot?: YearSlot
  state: ThemeState
}

function readSlot(slot: HolidaySlot): YearSlot {
  return {
    theme: slot.theme || null,
    start: parseWallClock(slot.start),
    end: parseWallClock(slot.end),
  }
}

export function readYear(year: HolidayYear): Year {
  return {
    now: parseWallClock(year.now),
    from: parseWallClock(year.from),
    to: parseWallClock(year.to),
    slots: year.slots.map(readSlot),
    segments: year.segments.map(readSlot),
  }
}

/** The style at a time. */
export function getSegmentAt(year: Year, time: number): YearSlot | undefined {
  return year.segments.find((item) => item.start <= time && time < item.end)
}

/** The next holiday theme after a time. */
export function getNextTheme(year: Year, time: number): YearSlot | undefined {
  return year.segments.find((item) => item.theme && item.start > time)
}

export function isPinnedAt(config: HolidayConfig, time: number): boolean {
  return config.enabled && time < parseWallClock(config.override.until)
}

/**
 * A row for every theme, the one that comes next first: with more than
 * twenty of them, the calendar is easier to read from today on. Themes
 * without a coming slot are last.
 */
export function getThemeRows(year: Year, config: HolidayConfig): ThemeRow[] {
  const { now } = year
  const live = getSegmentAt(year, now)?.theme ?? null
  const rows = HOLIDAY_THEME_IDS.map((theme): ThemeRow => {
    const slot = year.slots.find(
      (item) => item.theme === theme && item.end > now
    )
    const getState = (): ThemeState => {
      if (config.themes[theme]?.disabled) return { kind: 'off' }
      if (live === theme) return { kind: 'live' }
      if (!slot) return { kind: 'over' }
      if (slot.start <= now) return { kind: 'covered', by: live }
      const days = Math.floor(slot.start / DAY_MS) - Math.floor(now / DAY_MS)
      return { kind: 'coming', days }
    }
    return { theme, slot, state: getState() }
  })
  // The sort is stable: themes of the same day keep the order of the year.
  const getStart = (row: ThemeRow) => row.slot?.start ?? Number.MAX_VALUE
  return rows.sort((one, other) => getStart(one) - getStart(other))
}
