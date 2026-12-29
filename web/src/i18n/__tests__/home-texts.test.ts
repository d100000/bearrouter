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
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { afterEach, describe, expect, test, vi } from 'vitest'

import homeTextsLoader, {
  pickTexts,
  readStrings,
} from '../../../scripts/home-texts-loader.mjs'

describe('the texts of the home page', () => {
  test('are the keys that the source writes, however it quotes them', () => {
    const strings = readStrings(
      [
        `t('Stronger models.')`,
        `t("It's ready")`,
        `t('Don\\'t wait')`,
        't(`Plans and pricing`)',
      ].join('\n')
    )

    expect(
      pickTexts(
        {
          'Stronger models.': '模型更强，',
          "It's ready": '好了',
          "Don't wait": '别等',
          'Plans and pricing': '套餐与价格',
          'Allowed channel templates': '允许的渠道模板',
        },
        strings
      )
    ).toEqual({
      'Stronger models.': '模型更强，',
      "It's ready": '好了',
      "Don't wait": '别等',
      'Plans and pricing': '套餐与价格',
    })
  })

  test('hold what the first screen says and leave the console out', () => {
    const file = readFileSync(
      resolve(process.cwd(), 'src/i18n/locales/zh.json'),
      'utf8'
    )
    const whole = JSON.parse(file).translation
    const home = JSON.parse(
      homeTextsLoader.call(
        { addDependency: vi.fn(), addContextDependency: vi.fn() },
        file
      )
    ).translation

    for (const key of [
      'Stronger models.',
      'Smaller bills.',
      'Every vendor has its own key and its own bill.',
      'Average SLA',
      'Plans and pricing',
      'Get started',
      'Sign in',
    ]) {
      expect(home[key]).toBe(whole[key])
    }
    expect(Object.keys(home).length).toBeLessThan(Object.keys(whole).length / 5)
  })
})

describe('loading the texts', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/')
    window.localStorage.clear()
    vi.resetModules()
  })

  /** Opens the site at a path and reads the first language file. */
  async function startAt(path: string) {
    vi.resetModules()
    window.history.replaceState(null, '', path)
    const config = await import('../config')
    const first = await new Promise<unknown>((resolve) =>
      config.languageFiles.read('en', 'translation', (_error, texts) =>
        resolve(texts)
      )
    )
    return {
      first,
      complete: config.textsComplete,
      added: vi.spyOn(config.default, 'addResourceBundle'),
    }
  }

  test('a visit that starts on the home page gets the other texts afterwards, once', async () => {
    const texts = await startAt('/')
    expect(texts.first).toMatchObject({
      'Stronger models.': 'Stronger models.',
    })

    await texts.complete()
    expect(texts.added).toHaveBeenCalledExactlyOnceWith(
      'en',
      'translation',
      expect.objectContaining({
        'Allowed channel templates': expect.any(String),
      }),
      true,
      true
    )

    await texts.complete()
    expect(texts.added).toHaveBeenCalledOnce()
  })

  test('a visit that starts on another page has every text from the start', async () => {
    const texts = await startAt('/plans')
    expect(texts.first).toMatchObject({
      'Allowed channel templates': expect.any(String),
    })

    await texts.complete()
    expect(texts.added).not.toHaveBeenCalled()
  })
})
