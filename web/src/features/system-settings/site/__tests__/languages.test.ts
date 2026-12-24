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
import { describe, expect, it } from 'vitest'

import { INTERFACE_LANGUAGE_OPTIONS } from '@/i18n/languages'

import { parseEnabledLanguages } from '../languages'

describe('enabled languages option', () => {
  it('reads the saved list in display order', () => {
    expect(parseEnabledLanguages('["zhTW","en","zhCN"]')).toEqual([
      'zhCN',
      'en',
      'zhTW',
    ])
  })

  it('keeps Simplified Chinese on and drops unknown codes', () => {
    expect(parseEnabledLanguages('["en","xx"]')).toEqual(['zhCN', 'en'])
  })

  it('treats a missing or broken option as every language', () => {
    const all = INTERFACE_LANGUAGE_OPTIONS.map((option) => option.code)
    expect(parseEnabledLanguages('')).toEqual(all)
    expect(parseEnabledLanguages('{')).toEqual(all)
  })
})
