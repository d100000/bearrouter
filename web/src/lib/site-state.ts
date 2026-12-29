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
 * What the server wrote into the head of the page about the site, so that the
 * scripts need not ask for it before they draw the first screen. Null where
 * the page says nothing, as on a development server: then they ask.
 */
/**
 * The slogan that the page itself draws on the home page until the scripts
 * have drawn the first screen (index.html). Null where it drew none.
 */
export function findPageShell(): HTMLElement | null {
  return document.querySelector<HTMLElement>('#page-shell')
}

export function readSiteState(name: 'setup' | 'home'): string | null {
  return (
    document.querySelector<HTMLMetaElement>(`meta[name="site-${name}"]`)
      ?.content ?? null
  )
}
