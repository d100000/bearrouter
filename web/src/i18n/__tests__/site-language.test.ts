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
import { createInstance } from 'i18next'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import i18n, {
  applyAccountLanguage,
  applySiteLanguages,
  languageFiles,
  LANGUAGE_STORAGE_KEY,
} from '../config'

const site = { enabled_languages: ['zhCN', 'en'], default_language: 'zhCN' }

describe('interface language', () => {
  beforeEach(async () => {
    window.history.replaceState(null, '', '/')
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, 'zhCN')
    await applySiteLanguages(site)
  })

  afterEach(async () => {
    window.history.replaceState(null, '', '/')
    await applySiteLanguages({})
    window.localStorage.clear()
    await i18n.changeLanguage('en')
  })

  it.each([
    { name: 'follows an offered account language', account: 'en', want: 'en' },
    { name: 'skips one that is switched off', account: 'fr', want: 'zhCN' },
    {
      name: 'keeps the language a link asks for',
      search: '/?lang=zh-CN',
      account: 'en',
      want: 'zhCN',
    },
  ])('$name after sign-in', async ({ search, account, want }) => {
    if (search) window.history.replaceState(null, '', search)
    await applyAccountLanguage(account)
    expect(i18n.language).toBe(want)
  })

  it('has the texts of a language once it is loaded or switched to', async () => {
    // The shared instance is set up without files for all tests.
    const instance = createInstance()
    await instance.use(languageFiles).init({ lng: 'zhTW', load: 'currentOnly' })
    expect(instance.t('See plans')).toBe('查看方案')
    await instance.changeLanguage('zhCN')
    expect(instance.t('See plans')).toBe('查看套餐')
  })

  it('drops the language of the address when another one is chosen', async () => {
    window.history.replaceState(null, '', '/plans?lang=zh-CN&period=year')
    await i18n.changeLanguage('en')
    expect(window.location.search).toBe('?period=year')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
  })
})
