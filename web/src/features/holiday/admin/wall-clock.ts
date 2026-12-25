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
/**
 * The holiday settings use wall-clock times of the site, `2026-12-25T00:00`.
 * They are read as if they were UTC: only their order, their distance and
 * their digits matter, and the time zone of the browser must not move them.
 */

export const MINUTE_MS = 60_000
export const DAY_MS = 24 * 60 * MINUTE_MS

/** NaN for a time that is empty or cut short. */
export function parseWallClock(text: string): number {
  return Date.parse(`${text}Z`)
}

export function toWallClock(time: number): string {
  return new Date(time).toISOString().slice(0, 16)
}

/** A day, with its time unless that is midnight. */
export function formatWallClock(time: number, locale?: string): string {
  const atMidnight = time % DAY_MS === 0
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: atMidnight ? undefined : 'short',
    timeZone: 'UTC',
  }).format(time)
}

/** An end at midnight is the end of the day before. */
export function formatWallClockEnd(time: number, locale?: string): string {
  return formatWallClock(time % DAY_MS === 0 ? time - DAY_MS : time, locale)
}
