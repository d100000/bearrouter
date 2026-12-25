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
import { render, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { PublicHeader } from '../public-header'

// The bar needs no router here: a link is rendered as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: (props: ComponentProps<'a'> & { to: string }) => {
    const { to, ...anchor } = props
    return <a {...anchor} href={to} />
  },
  useNavigate: () => vi.fn(),
  useRouterState: () => ({ location: { pathname: '/' } }),
}))

/** jsdom lays nothing out, so the two widths the bar compares are given. */
function renderHeader(widths: { links: number; room: number }) {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(
    widths.links
  )
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(widths.room)
  vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: {} } })
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <PublicHeader
        showAuthButtons={false}
        showNotifications={false}
        showLanguageSwitcher={false}
      />
    </QueryClientProvider>
  )
  return within(screen.getByRole('banner')).getByRole('link', {
    name: 'Rankings',
  })
}

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

it('keeps the links in the bar while they fit beside the rest of it', () => {
  const rankings = renderHeader({ links: 400, room: 520 })

  expect(rankings.closest('[inert]')).toBeNull()
})

it('takes links that do not fit out of reach instead of cutting them short', () => {
  const rankings = renderHeader({ links: 560, room: 320 })

  expect(rankings.closest('[inert]')).not.toBeNull()
  expect(rankings).toHaveTextContent('Rankings')
  expect(
    screen.getByRole('button', { name: 'Toggle navigation menu' })
  ).toBeInTheDocument()
})
