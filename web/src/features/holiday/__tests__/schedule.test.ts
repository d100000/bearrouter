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
import { expect, test } from 'vitest'

import { findTextLedges } from '../lib/ledges'
import { getNextChange, getThemeAt, readHolidayStatus } from '../lib/schedule'

const SCHEDULE = {
  amount: 'normal',
  parts: ['fall', 'pile'],
  areas: ['public'],
  themes: [
    { theme: 'christmas', at: 1_000 },
    { theme: 'newyear', at: 2_000 },
    { theme: '', at: 3_000 },
  ],
}

test('a page follows the timetable while it stays open', () => {
  const status = readHolidayStatus(SCHEDULE)
  if (!status) throw new Error('The status must be readable')

  expect(getThemeAt(status, 1_500_000)).toBe('christmas')
  expect(getNextChange(status, 1_500_000)).toBe(2_000_000)
  expect(getThemeAt(status, 2_000_000)).toBe('newyear')
  expect(getThemeAt(status, 9_000_000)).toBeNull()
  expect(getNextChange(status, 9_000_000)).toBeNull()
})

test('a visitor whose clock is slow still gets the current theme', () => {
  const status = readHolidayStatus(SCHEDULE)
  expect(status && getThemeAt(status, 0)).toBe('christmas')
})

test.each([undefined, null, 'christmas', {}])(
  'a status without holiday themes gives the standard style: %s',
  (value) => {
    expect(readHolidayStatus(value)).toBeNull()
  }
)

test('snow lies on the upper strokes of a letter, not between its strokes', () => {
  // Two bars, 4 pixels apart: too close for snow on the lower one.
  const isFilled = (_: number, y: number) => y === 10 || y === 15
  const ledges = findTextLedges(isFilled, 20, 30, 9)

  expect(ledges).toHaveLength(1)
  expect(new Set(ledges[0].ys)).toEqual(new Set([10]))
})
