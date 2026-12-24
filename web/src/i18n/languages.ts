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
export const INTERFACE_LANGUAGE_OPTIONS = [
  { code: 'zhCN', label: '简体中文' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
  { code: 'ru', label: 'Русский' },
  { code: 'ja', label: '日本語' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'zhTW', label: '繁體中文' },
] as const

export type InterfaceLanguageCode =
  (typeof INTERFACE_LANGUAGE_OPTIONS)[number]['code']

export function normalizeInterfaceLanguage(value?: string | null): string {
  if (!value) return 'en'

  let normalized = value.trim().replaceAll('_', '-').toLowerCase()
  if (
    value === 'zh-TW' ||
    value === 'zh-HK' ||
    value === 'zh-MO' ||
    value === 'zhTW'
  ) {
    normalized = 'zhTW'
  }
  if (value === 'zh-CN' || value === 'zh-Hans' || value === 'zhCN') {
    normalized = 'zhCN'
  }

  return INTERFACE_LANGUAGE_OPTIONS.some((lang) => lang.code === normalized)
    ? normalized
    : 'en'
}

/**
 * Map a browser-detected locale onto the interface language codes this project
 * uses with i18next (`zhCN` / `zhTW`).
 *
 * Browsers report standard BCP-47 tags (`zh-CN`, `zh-TW`, `zh-Hant`, `zh`, ...),
 * but `supportedLngs`/resources use the non-standard camelCase codes, so without
 * this mapping a Chinese browser would never match and fall back to English.
 * Non-Chinese codes are returned unchanged so i18next's own `supportedLngs`
 * matching still applies (e.g. `fr-FR` -> `fr`, `ja` -> `ja`).
 */
export function convertDetectedLanguage(value: string): string {
  const lower = value.trim().replaceAll('_', '-').toLowerCase()
  if (!lower.startsWith('zh')) return value
  if (
    lower === 'zhtw' ||
    lower === 'zh-tw' ||
    lower === 'zh-hk' ||
    lower === 'zh-mo' ||
    lower.startsWith('zh-hant')
  ) {
    return 'zhTW'
  }
  return 'zhCN'
}

/**
 * Convert an interface language code (the values i18next uses, such as `zhCN` /
 * `zhTW`) into a valid BCP-47 locale tag that the `Intl.*` APIs accept.
 *
 * `new Intl.NumberFormat('zhCN')` throws `RangeError: Invalid language tag`, so
 * any locale derived from `i18n.language` / `i18n.resolvedLanguage` MUST be run
 * through this before it reaches an `Intl` constructor. Unknown values fall back
 * to `undefined`, which makes `Intl` use the runtime default locale.
 */
export function toIntlLocale(value?: string | null): string | undefined {
  if (!value) return undefined
  switch (value) {
    case 'zhCN':
      return 'zh-CN'
    case 'zhTW':
      return 'zh-TW'
    default:
      break
  }
  try {
    return Intl.getCanonicalLocales(value)[0]
  } catch {
    return undefined
  }
}

export const DEFAULT_INTERFACE_LANGUAGE: InterfaceLanguageCode = 'zhCN'

/** Our code for a locale tag such as `zh-Hant-TW` or `fr-FR`, if we have it. */
function matchInterfaceLanguage(
  value: unknown
): InterfaceLanguageCode | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const code = convertDetectedLanguage(value).trim()
  const base = code.toLowerCase().split(/[-_]/)[0]
  return INTERFACE_LANGUAGE_OPTIONS.find(
    (option) => option.code === code || option.code === base
  )?.code
}

/** The part of `/api/status` that decides which languages a site offers. */
export type SiteLanguageSettings = {
  enabled_languages?: unknown
  default_language?: unknown
}

/**
 * The languages an administrator turned on, in our display order. A status
 * without the setting, or one naming no language we have, offers all of them.
 */
export function getEnabledLanguageOptions(
  settings?: SiteLanguageSettings | null
) {
  const enabled = settings?.enabled_languages
  if (!Array.isArray(enabled)) return [...INTERFACE_LANGUAGE_OPTIONS]
  const codes = new Set(enabled.map(matchInterfaceLanguage))
  const options = INTERFACE_LANGUAGE_OPTIONS.filter((option) =>
    codes.has(option.code)
  )
  return options.length > 0 ? options : [...INTERFACE_LANGUAGE_OPTIONS]
}

/**
 * Pick the interface language: `?lang=`, then the language saved with the
 * account, then the visitor's earlier choice, then the browser's preferences, then the site default. Languages the site does not
 * offer are skipped at every step.
 */
export function resolveInterfaceLanguage(options: {
  search?: string
  account?: string | null
  stored?: string | null
  browserLanguages?: readonly string[]
  settings?: SiteLanguageSettings | null
}): InterfaceLanguageCode {
  const enabled = getEnabledLanguageOptions(options.settings)
  const candidates = [
    new URLSearchParams(options.search ?? '').get('lang'),
    options.account,
    options.stored,
    ...(options.browserLanguages ?? []),
    options.settings?.default_language,
    DEFAULT_INTERFACE_LANGUAGE,
  ]
  for (const candidate of candidates) {
    const code = matchInterfaceLanguage(candidate)
    if (code && enabled.some((option) => option.code === code)) return code
  }
  return enabled[0].code
}
