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
import {
  DEFAULT_INTERFACE_LANGUAGE,
  INTERFACE_LANGUAGE_OPTIONS,
  type InterfaceLanguageCode,
} from '@/i18n/languages'

/**
 * Languages of the saved option, in display order. Simplified Chinese is
 * always on; a missing or broken option means every language is on.
 */
export function parseEnabledLanguages(value: string): InterfaceLanguageCode[] {
  let saved: unknown
  try {
    saved = JSON.parse(value)
  } catch {
    saved = null
  }
  return INTERFACE_LANGUAGE_OPTIONS.map((option) => option.code).filter(
    (code) =>
      !Array.isArray(saved) ||
      code === DEFAULT_INTERFACE_LANGUAGE ||
      saved.includes(code)
  )
}
