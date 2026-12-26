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
/** In the order of the year from December on, as the server has them. */
export const HOLIDAY_THEME_IDS = [
  'christmas',
  'newyear',
  'lunar',
  'valentine',
  'lantern',
  'womensday',
  'eid',
  'stpatrick',
  'nowruz',
  'holi',
  'easter',
  'earthday',
  'labourday',
  'mothersday',
  'childrensday',
  'dragonboat',
  'fathersday',
  'solstice',
  'tanabata',
  'qixi',
  'midautumn',
  'teachersday',
  'halloween',
  'diwali',
  'dayofdead',
  'thanksgiving',
] as const
export type HolidayThemeId = (typeof HOLIDAY_THEME_IDS)[number]

/** What falls, what gathers on edges and the drawings inside boxes. */
export const HOLIDAY_PARTS = ['fall', 'pile', 'corner'] as const
export type HolidayPart = (typeof HOLIDAY_PARTS)[number]

export const HOLIDAY_AREAS = ['public', 'auth', 'console', 'admin'] as const
export type HolidayArea = (typeof HOLIDAY_AREAS)[number]

export const HOLIDAY_AMOUNTS = ['few', 'normal', 'many'] as const
export type HolidayAmount = (typeof HOLIDAY_AMOUNTS)[number]

/** The `holiday` field of `/api/status`; null while the themes are off. */
export type HolidayStatus = {
  amount: HolidayAmount
  parts: HolidayPart[]
  areas: HolidayArea[]
  /** The wish of the holiday is written out; a server without it means yes. */
  greeting?: boolean
  /** The style of now and the next ones; an empty theme is the standard style. */
  themes: { theme: HolidayThemeId | ''; at: number }[]
}

export function isHolidayTheme(value: unknown): value is HolidayThemeId {
  return HOLIDAY_THEME_IDS.includes(value as HolidayThemeId)
}
