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
import type { LocalizedContent } from '@/features/plans'

/** Languages an administrator may add besides the Simplified Chinese main fields. */
export const CONTENT_LOCALES = ['en', 'zh-TW'] as const
export type ContentLocale = (typeof CONTENT_LOCALES)[number]

/** Form values of the optional languages; every field is present, maybe empty. */
export function readLocalizedContent<Field extends string>(
  content: LocalizedContent | null | undefined,
  fields: readonly Field[]
): Record<ContentLocale, Record<Field, string>> {
  const read = (locale: ContentLocale) =>
    Object.fromEntries(
      fields.map((field) => [field, content?.[locale]?.[field] ?? ''])
    ) as Record<Field, string>
  return { en: read('en'), 'zh-TW': read('zh-TW') }
}

/**
 * Content to store: blank fields are left out so the page falls back to the
 * main field, and languages this form does not edit are kept.
 */
export function cleanLocalizedContent(
  values: Record<ContentLocale, Record<string, string | undefined>>,
  original?: LocalizedContent | null
): LocalizedContent {
  const content: LocalizedContent = { ...original }
  for (const locale of CONTENT_LOCALES) {
    const filled = Object.entries(values[locale]).filter(([, text]) =>
      text?.trim()
    )
    if (filled.length > 0) {
      content[locale] = Object.fromEntries(
        filled.map(([field, text]) => [field, text?.trim()])
      )
    } else {
      delete content[locale]
    }
  }
  return content
}
