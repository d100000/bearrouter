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
import { toIntlLocale } from '@/i18n/languages'

import type { LocalizedContent } from '../types'

export type LocalizedSource = { i18n?: LocalizedContent | null }

function getLocalizedFields(
  source: LocalizedSource,
  language: string
): Record<string, string | undefined> | undefined {
  const locale = toIntlLocale(language)
  if (!source.i18n || !locale) return undefined
  return (
    source.i18n[locale] ??
    source.i18n[language] ??
    source.i18n[locale.split('-')[0]] ??
    undefined
  )
}

/**
 * Read one admin-written field in the interface language. The main field holds
 * the copy of the site's default language and is the last fallback. A reader
 * of a language other than Chinese gets the English copy before it, since the
 * default language is Chinese unless the site changed it.
 */
export function localizedField(
  source: LocalizedSource | null | undefined,
  field: string,
  language: string
): string {
  if (!source) return ''
  const translated = getLocalizedFields(source, language)?.[field]
  if (typeof translated === 'string' && translated.trim()) return translated

  if (!toIntlLocale(language)?.startsWith('zh')) {
    const english = source.i18n?.en?.[field]
    if (typeof english === 'string' && english.trim()) return english
  }

  const main = (source as Record<string, unknown>)[field]
  return typeof main === 'string' ? main : ''
}

/** Read several admin-written fields at once; see `localizedField`. */
export function pickLocalized<Field extends string>(
  source: LocalizedSource | null | undefined,
  fields: readonly Field[],
  language: string
): Record<Field, string> {
  return Object.fromEntries(
    fields.map((field) => [field, localizedField(source, field, language)])
  ) as Record<Field, string>
}
