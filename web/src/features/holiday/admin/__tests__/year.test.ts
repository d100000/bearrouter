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

import en from '@/i18n/locales/en.json'
import fr from '@/i18n/locales/fr.json'
import ja from '@/i18n/locales/ja.json'
import ru from '@/i18n/locales/ru.json'
import vi from '@/i18n/locales/vi.json'
import zhTW from '@/i18n/locales/zh-TW.json'
import zh from '@/i18n/locales/zh.json'

import { HOLIDAY_THEME_IDS } from '../../types'
import type { HolidayConfig, HolidayYear } from '../api'
import { HOLIDAY_RULE_LABELS, HOLIDAY_THEME_LABELS } from '../labels'
import { getThemeRows, readYear } from '../year'

const CONFIG: HolidayConfig = {
  enabled: true,
  themes: { womensday: { disabled: true, start: '', end: '', yearly: true } },
  override: { theme: '', until: '' },
  amount: 'normal',
  parts: ['fall'],
  areas: ['public'],
  greeting: true,
}

/** The middle of February: Valentine's Day inside the Spring Festival. */
const YEAR: HolidayYear = {
  now: '2027-02-13T09:00',
  from: '2027-02-01T00:00',
  to: '2028-02-01T00:00',
  slots: [
    { theme: 'christmas', start: '2027-12-01T00:00', end: '2027-12-27T00:00' },
    { theme: 'lunar', start: '2027-01-30T00:00', end: '2027-02-21T00:00' },
    { theme: 'valentine', start: '2027-02-12T00:00', end: '2027-02-15T00:00' },
    { theme: 'lantern', start: '2027-02-19T00:00', end: '2027-02-21T00:00' },
    { theme: 'womensday', start: '2027-03-07T00:00', end: '2027-03-09T00:00' },
    { theme: 'eid', start: '2027-03-09T00:00', end: '2027-03-13T00:00' },
  ],
  segments: [
    { theme: 'valentine', start: '2027-02-13T09:00', end: '2027-02-15T00:00' },
    { theme: 'lunar', start: '2027-02-15T00:00', end: '2027-02-19T00:00' },
    { theme: 'lantern', start: '2027-02-19T00:00', end: '2027-02-21T00:00' },
    { theme: '', start: '2027-02-21T00:00', end: '2027-03-09T00:00' },
  ],
}

test('the themes are listed from today on, the one that comes next first', () => {
  const rows = getThemeRows(readYear(YEAR), CONFIG)

  expect(rows.slice(0, 6).map((row) => [row.theme, row.state])).toEqual([
    ['lunar', { kind: 'covered', by: 'valentine' }],
    ['valentine', { kind: 'live' }],
    ['lantern', { kind: 'coming', days: 6 }],
    ['womensday', { kind: 'off' }],
    ['eid', { kind: 'coming', days: 24 }],
    ['christmas', { kind: 'coming', days: 291 }],
  ])
})

test('themes without a coming slot follow in the order of the year', () => {
  const rows = getThemeRows(readYear(YEAR), CONFIG)

  expect(rows).toHaveLength(HOLIDAY_THEME_IDS.length)
  expect(rows.slice(6, 9).map((row) => [row.theme, row.state.kind])).toEqual([
    ['newyear', 'over'],
    ['stpatrick', 'over'],
    ['nowruz', 'over'],
  ])
})

test('every theme has its name and its date rule in every language', () => {
  const locales = { en, zh, 'zh-TW': zhTW, fr, ja, ru, vi }
  const keys = HOLIDAY_THEME_IDS.flatMap((theme) => [
    HOLIDAY_THEME_LABELS[theme],
    HOLIDAY_RULE_LABELS[theme],
  ])

  for (const [language, locale] of Object.entries(locales)) {
    const table: Record<string, string> = locale.translation
    const missing = keys.filter((key) => !table[key])
    expect(missing, language).toEqual([])
  }
})
