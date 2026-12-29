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
 * The opening of a page. A page that takes long shows the mark of the brand
 * in the meantime (index.html) and drops it once the scripts have drawn the
 * first screen, which they say with the event below.
 */
const READY_EVENT = 'page-ready'

/** The first screen has this long to come to rest before anything is added
 * to the page, and the browser this long to find a moment to spare. */
const REST_MS = 1800
const IDLE_LIMIT_MS = 2000

/** Tells the page that the scripts have drawn its first screen. */
export function markPageReady(): void {
  document.dispatchEvent(new Event(READY_EVENT))
}

let settled: Promise<void> | undefined

/**
 * Resolves once the page a visitor came for is there and at rest: everything
 * the page needs has loaded, the first screen has finished opening and the
 * browser has a moment to spare. Decoration starts here, so that it never
 * competes with the content for the network or the processor. Later pages of
 * the same visit do not wait again.
 */
export function whenPageSettled(): Promise<void> {
  settled ??= (async () => {
    if (document.readyState !== 'complete') {
      await new Promise<void>((resolve) => {
        window.addEventListener('load', () => resolve(), { once: true })
      })
    }
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, REST_MS)
    })
    await new Promise<void>((resolve) => {
      if (typeof window.requestIdleCallback !== 'function') {
        resolve()
        return
      }
      window.requestIdleCallback(() => resolve(), { timeout: IDLE_LIMIT_MS })
    })
  })()
  return settled
}
