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
/**
 * The site has one theme. The hooks stay so that charts and other drawings
 * outside CSS keep one place to ask, with the shape they were written for.
 */
const THEME = { resolvedTheme: 'dark' } as const

const THEME_CUSTOMIZATION = {
  customization: { preset: 'default', radius: 'default' },
} as const

export function useTheme(): { resolvedTheme: 'dark' | 'light' } {
  return THEME
}

export function useThemeCustomization() {
  return THEME_CUSTOMIZATION
}
