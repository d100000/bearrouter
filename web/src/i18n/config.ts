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
import i18n, { type BackendModule } from 'i18next'
import { initReactI18next } from 'react-i18next'

import {
  resolveInterfaceLanguage,
  toIntlLocale,
  type SiteLanguageSettings,
} from './languages'

/**
 * One file per language, about 700 kB each: only the language on screen is
 * downloaded, the others when someone switches to them.
 */
const LANGUAGE_FILES = {
  en: () => import('./locales/en.json'),
  zhCN: () => import('./locales/zh.json'),
  fr: () => import('./locales/fr.json'),
  ru: () => import('./locales/ru.json'),
  ja: () => import('./locales/ja.json'),
  vi: () => import('./locales/vi.json'),
  zhTW: () => import('./locales/zh-TW.json'),
}

/**
 * The same files with the texts of the home page alone, a few kB each. The
 * build cuts them out (scripts/home-texts-loader.mjs).
 */
const HOME_LANGUAGE_FILES = {
  en: () => import('./locales/en.json?home'),
  zhCN: () => import('./locales/zh.json?home'),
  fr: () => import('./locales/fr.json?home'),
  ru: () => import('./locales/ru.json?home'),
  ja: () => import('./locales/ja.json?home'),
  vi: () => import('./locales/vi.json?home'),
  zhTW: () => import('./locales/zh-TW.json?home'),
}

/** The whole file follows this long after the texts of the home page. */
const WHOLE_FILE_DELAY_MS = 3000

// A visit that starts on the home page shows it with its own texts first: the
// first screen does not wait for those of the console.
let homeFirst = window.location.pathname === '/'
/** Loads the texts that are still missing; null when there are none. */
let loadRest: (() => Promise<void>) | null = null

/**
 * Settles once every text of the language on screen is there. Pages other
 * than the home page wait for it.
 */
export function textsComplete(): Promise<void> {
  return loadRest?.() ?? Promise.resolve()
}

export const languageFiles: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read: async (language, _namespace, done) => {
    const name = language as keyof typeof LANGUAGE_FILES
    const loadWhole = async () => (await LANGUAGE_FILES[name]()).default
    try {
      if (!homeFirst) {
        done(null, (await loadWhole()).translation)
        return
      }
      homeFirst = false
      done(null, (await HOME_LANGUAGE_FILES[name]()).default.translation)
    } catch (error) {
      done(error as Error, null)
      return
    }
    let rest: Promise<void> | null = null
    loadRest = () => {
      rest ??= loadWhole()
        .then((file) => {
          i18n.addResourceBundle(
            language,
            'translation',
            file.translation,
            true,
            true
          )
          loadRest = null
        })
        // A text that is missing shows in English; the next page asks again.
        .catch(() => {
          rest = null
        })
      return rest
    }
    window.setTimeout(() => void loadRest?.(), WHOLE_FILE_DELAY_MS)
  },
}

export const LANGUAGE_STORAGE_KEY = 'i18nextLng'

function readStoredLanguage(): string | null {
  try {
    return window.localStorage.getItem(LANGUAGE_STORAGE_KEY)
  } catch {
    return null
  }
}

function storeLanguage(language: string): void {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language)
  } catch {
    // The choice then lasts until the page is closed.
  }
}

function setDocumentLanguage(language: string): void {
  // The type scale and the font order in theme.css follow this attribute.
  document.documentElement.lang = toIntlLocale(language) ?? language
}

let siteSettings: SiteLanguageSettings | null = null

function detectLanguage(account?: string) {
  return resolveInterfaceLanguage({
    search: window.location.search,
    account,
    stored: readStoredLanguage(),
    browserLanguages: navigator.languages,
    settings: siteSettings,
  })
}

const initialLanguage = detectLanguage()
if (new URLSearchParams(window.location.search).has('lang')) {
  storeLanguage(initialLanguage)
}
setDocumentLanguage(initialLanguage)

/** Settles once the first language is loaded, or could not be. */
export const languageReady = i18n
  .use(languageFiles)
  .use(initReactI18next)
  .init({
    lng: initialLanguage,
    // Every file has every key, and a key is its own English text.
    fallbackLng: false,
    supportedLngs: ['en', 'zhCN', 'fr', 'ru', 'ja', 'vi', 'zhTW'],
    load: 'currentOnly',
    nsSeparator: false, // Allow literal colons in keys (e.g., URLs, labels)
    debug: import.meta.env.DEV,
    // Texts that arrive after the first screen show at once.
    react: { useSuspense: false, bindI18nStore: 'added' },
    interpolation: {
      escapeValue: false, // not needed for react as it escapes by default
    },
  })

let followingSite = false

i18n.on('languageChanged', (language) => {
  setDocumentLanguage(language)
  // Remember choices, not what the site picked for the visitor: a later change
  // of the site's languages must still reach people who never chose.
  if (followingSite) return
  storeLanguage(language)
  // A link's `?lang=` has done its work once another language is chosen.
  const url = new URL(window.location.href)
  if (url.searchParams.has('lang')) {
    url.searchParams.delete('lang')
    window.history.replaceState(window.history.state, '', url)
  }
})

/**
 * Check the current language against the languages the site offers, once
 * `/api/status` is known, and move to an offered one when needed.
 */
export async function applySiteLanguages(
  settings: SiteLanguageSettings
): Promise<void> {
  siteSettings = settings
  const language = detectLanguage()
  if (language === i18n.language) return
  followingSite = true
  try {
    await i18n.changeLanguage(language)
  } finally {
    followingSite = false
  }
}

/** Move to the language saved with the account, if the site offers it. */
export async function applyAccountLanguage(account: string): Promise<void> {
  const language = detectLanguage(account)
  if (language !== i18n.language) await i18n.changeLanguage(language)
}

export default i18n
