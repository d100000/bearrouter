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

import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const page = new DOMParser().parseFromString(
  readFileSync(resolve(process.cwd(), 'index.html'), 'utf8'),
  'text/html'
)
const loaderMarkup = page.querySelector('#page-loader')?.outerHTML ?? ''
const openingScript = page.querySelector('#page-opening')?.textContent ?? ''

/** Opens a page the way the browser does: the markup, then its script. */
function openPage(options: { slogan?: boolean } = {}) {
  document.body.innerHTML =
    (options.slogan ? '<div id="page-shell"></div>' : '') + loaderMarkup
  // eslint-disable-next-line no-new-func -- the script of the page itself
  new Function(openingScript)()
  return {
    loader: () => document.querySelector<HTMLElement>('#page-loader'),
    ready: () => document.dispatchEvent(new Event('page-ready')),
  }
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  document.title = 'Acme Router'
})

afterEach(() => {
  vi.useRealTimers()
  vi.resetModules()
  document.head.querySelector('meta[name="site-logo"]')?.remove()
  document.body.innerHTML = ''
})

test('a page that is drawn in time shows nothing in between', () => {
  const view = openPage()
  expect(view.loader()).not.toBeVisible()

  vi.advanceTimersByTime(390)
  expect(view.loader()).not.toBeVisible()
  view.ready()

  expect(view.loader()).toBeNull()
  vi.advanceTimersByTime(1000)
  expect(document.querySelector('#page-loader')).toBeNull()
})

test('a page that takes long shows the mark and the name of the site meanwhile', () => {
  const view = openPage()

  vi.advanceTimersByTime(400)

  expect(view.loader()).toBeVisible()
  expect(view.loader()?.querySelector('svg')).not.toBeNull()
  expect(view.loader()).toHaveTextContent('Acme Router')
})

test('a site with a logo of its own shows that logo in place of the bear', () => {
  const meta = document.createElement('meta')
  meta.name = 'site-logo'
  meta.content = '/own-logo.png'
  document.head.append(meta)
  const view = openPage()

  vi.advanceTimersByTime(400)

  expect(view.loader()?.querySelector('img')).toHaveAttribute(
    'src',
    '/own-logo.png'
  )
  expect(view.loader()?.querySelector('svg')).toBeNull()
})

test('the mark leaves the moment the page is drawn, however short it was there', () => {
  const view = openPage()
  vi.advanceTimersByTime(410)
  expect(view.loader()).toBeVisible()

  view.ready()
  expect(view.loader()).toHaveAttribute('data-leaving')

  vi.advanceTimersByTime(250)
  expect(view.loader()).toBeNull()
})

test('the mark counts nothing: it makes no claim about how far the page is', () => {
  const view = openPage()

  vi.advanceTimersByTime(3000)

  expect(view.loader()?.textContent?.trim()).toBe('Acme Router')
})

test('the home page waits with its own slogan and never shows the mark', () => {
  const view = openPage({ slogan: true })
  expect(view.loader()).toBeNull()

  vi.advanceTimersByTime(5000)

  expect(document.querySelector('#page-loader')).toBeNull()
  expect(document.querySelector('#page-shell')).not.toBeNull()
})

test('a page whose scripts never come is not left behind the mark', () => {
  const view = openPage()
  vi.advanceTimersByTime(14_000)
  expect(view.loader()).toBeVisible()

  vi.advanceTimersByTime(1500)

  expect(view.loader()).toBeNull()
})

test('decoration waits for the first screen to come to rest', async () => {
  const { whenPageSettled } = await import('../page-opening')
  const settled = vi.fn()
  void whenPageSettled().then(settled)

  await vi.advanceTimersByTimeAsync(1700)
  expect(settled).not.toHaveBeenCalled()

  await vi.advanceTimersByTimeAsync(2200)
  expect(settled).toHaveBeenCalledOnce()
})
