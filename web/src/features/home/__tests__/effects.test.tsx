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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'
import { useEffectsStore } from '@/stores/effects-store'

import { Home } from '../index'

// The page needs no router here: a link is rendered as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: (props: ComponentProps<'a'> & { to: string }) => {
    const { to, ...anchor } = props
    return <a {...anchor} href={to} />
  },
  useNavigate: () => vi.fn(),
  useRouterState: () => ({ location: { pathname: '/' } }),
}))

function renderHome() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <Home />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  // Nothing the page asks for arrives: the scene does not depend on it.
  vi.spyOn(api, 'get').mockReturnValue(new Promise(() => {}))
  const meta = document.createElement('meta')
  meta.name = 'site-home'
  meta.content = 'standard'
  document.head.append(meta)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.head.querySelector('meta[name="site-home"]')?.remove()
  useEffectsStore.setState({ still: false })
  window.localStorage.clear()
})

test('without effects the home page has no scene of blocks and shows the picture of the bear', () => {
  const scene = () => document.querySelector('main > [aria-hidden] > canvas')
  const { container } = renderHome()
  expect(scene()).not.toBeNull()

  act(() => useEffectsStore.getState().setStill(true))

  expect(scene()).toBeNull()
  expect(
    container.querySelectorAll('img[src="/brand/bear-mark.svg"]').length
  ).toBeGreaterThan(0)
})

test('without effects the bear and its disc are told to stay at rest', () => {
  const { container } = renderHome()
  const bear = () => container.querySelector('.bear-orbit')
  expect(bear()).not.toHaveAttribute('data-still')

  act(() => useEffectsStore.getState().setStill(true))

  expect(bear()).toHaveAttribute('data-still')
})
