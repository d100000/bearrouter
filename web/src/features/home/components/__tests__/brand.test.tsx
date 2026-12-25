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
import { render, screen } from '@testing-library/react'
import { createRef, type ComponentProps, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'
import { DEFAULT_SYSTEM_NAME } from '@/lib/constants'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { Closing } from '../closing'
import { Hero } from '../hero'

// The buttons need no router here: a link is rendered as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: (props: ComponentProps<'a'> & { to: string }) => {
    const { to, ...anchor } = props
    return <a {...anchor} href={to} />
  },
}))

const SITE_NAME = 'Acme Router'

function renderOnSite(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(<QueryClientProvider client={client}>{children}</QueryClientProvider>)
}

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: { system_name: SITE_NAME } },
  })
  useSystemConfigStore.getState().setConfig({ systemName: SITE_NAME })
})

afterEach(() => {
  vi.restoreAllMocks()
  useSystemConfigStore.getState().setConfig({ systemName: DEFAULT_SYSTEM_NAME })
  window.localStorage.clear()
})

test('the first screen leads with the slogan and names the site beside it', () => {
  renderOnSite(<Hero formationRef={createRef()} />)

  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Stronger models. Smaller bills.',
    })
  ).toBeInTheDocument()
  expect(screen.getByText(SITE_NAME)).toBeInTheDocument()
})

test('the last screen is headed by the name of the site, under both halves of the slogan', () => {
  renderOnSite(<Closing formationRef={createRef()} />)

  expect(
    screen.getByRole('heading', { level: 2, name: SITE_NAME })
  ).toBeInTheDocument()
  expect(screen.getByText(/Stronger models.*Smaller bills/)).toBeInTheDocument()
})
