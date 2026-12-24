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

export const languageFiles: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read: async (language, _namespace, done) => {
    try {
      const load = LANGUAGE_FILES[language as keyof typeof LANGUAGE_FILES]
      done(null, (await load()).default.translation)
    } catch (error) {
      done(error as Error, null)
    }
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
    react: { useSuspense: false },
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
