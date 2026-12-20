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
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { api } from '@/lib/api'

import { AuthCooldowns } from '../index'

const now = Math.floor(Date.now() / 1000)
const active = [
  {
    id: 7,
    flow: 'login',
    address: '203.0.113.7',
    strikes: 2,
    cooldown_until: now + 3 * 3600,
  },
  {
    id: 8,
    flow: 'register',
    address: '2001:db8:1:2::/64',
    strikes: 1,
    cooldown_until: now + 600,
  },
  // Its time is already up on the server's clock.
  {
    id: 9,
    flow: 'login',
    address: '198.51.100.9',
    strikes: 1,
    cooldown_until: now - 5,
  },
]
const records = [
  {
    id: 3,
    flow: 'login',
    address: '203.0.113.7',
    strike: 2,
    failures: 10,
    started_at: now - 60,
    ends_at: now + 3 * 3600,
    released_at: 0,
    released_by: 0,
  },
  {
    id: 2,
    flow: 'login',
    address: '203.0.113.7',
    strike: 1,
    failures: 10,
    started_at: now - 7200,
    ends_at: now - 6300,
    released_at: 0,
    released_by: 0,
  },
  {
    id: 1,
    flow: 'register',
    address: '192.0.2.44',
    strike: 1,
    failures: 10,
    started_at: now - 9000,
    ends_at: now - 8100,
    released_at: now - 8800,
    released_by: 1,
  },
]

function renderBoard(recordTotal: () => number = () => 45) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  const get = vi.spyOn(api, 'get').mockImplementation(async (url) => ({
    data: {
      success: true,
      data: {
        page: {
          total: url === '/api/auth-cooldown' ? active.length : recordTotal(),
          items: url === '/api/auth-cooldown' ? active : records,
        },
        now,
      },
    },
  }))
  const post = vi
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { success: true } })
  render(
    <QueryClientProvider client={client}>
      <AuthCooldowns />
      <Toaster />
    </QueryClientProvider>
  )
  return { get, post }
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('lists the addresses that are cooling down and releases one after confirmation', async () => {
  const user = userEvent.setup()
  const { get, post } = renderBoard()
  const row = (await screen.findByText('203.0.113.7')).closest(
    'tr'
  ) as HTMLElement
  expect(within(row).getByText('Sign-in')).toBeVisible()
  expect(within(row).getByText('Round 2')).toBeVisible()
  expect(within(row).getByText(/^(3:00:00|2:59:5\d)$/)).toBeVisible()
  expect(screen.getByText('2001:db8:1:2::/64').closest('tr')).toHaveTextContent(
    /Sign-up.*Round 1.*(10:00|9:5\d)/
  )
  // A cooldown that has run out is not shown as running.
  expect(screen.queryByText('198.51.100.9')).toBeNull()

  await user.click(within(row).getByRole('button', { name: 'Release' }))
  const dialog = await screen.findByRole('alertdialog')
  expect(dialog).toHaveTextContent('203.0.113.7 can try again at once')
  expect(post).not.toHaveBeenCalled()
  const calls = get.mock.calls.length
  await user.click(within(dialog).getByRole('button', { name: 'Release' }))
  await waitFor(() =>
    expect(post).toHaveBeenCalledExactlyOnceWith('/api/auth-cooldown/7/release')
  )
  expect(await screen.findByText('Cooldown released')).toBeVisible()
  await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(calls))
})

it('shows the history with its outcome and pages and filters it', async () => {
  const user = userEvent.setup()
  const { get } = renderBoard()
  await user.click(screen.getByRole('tab', { name: 'Cooldown history' }))
  const released = (await screen.findByText('192.0.2.44')).closest(
    'tr'
  ) as HTMLElement
  expect(released).toHaveTextContent(/Sign-up.*Round 1.*10.*15:00/)
  expect(within(released).getByText('Released by admin #1')).toBeVisible()
  expect(screen.getByText('In cooldown', { selector: 'td *' })).toBeVisible()
  expect(screen.getByText('Ended')).toBeVisible()
  expect(screen.getByText('45 records')).toBeVisible()

  await user.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith(
      '/api/auth-cooldown/records',
      expect.objectContaining({
        params: { flow: '', address: '', p: 2, page_size: 20 },
      })
    )
  )

  await user.selectOptions(screen.getByLabelText('Type'), 'register')
  await user.type(screen.getByLabelText('IP address'), ' 192.0.2. ')
  await user.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith(
      '/api/auth-cooldown/records',
      expect.objectContaining({
        params: { flow: 'register', address: '192.0.2.', p: 1, page_size: 20 },
      })
    )
  )
})

it('starts the other list at its first page and steps back when a list shrinks', async () => {
  const user = userEvent.setup()
  let total = 45
  const { get } = renderBoard(() => total)
  await user.click(screen.getByRole('tab', { name: 'Cooldown history' }))
  await screen.findByText('192.0.2.44')
  await user.click(screen.getByRole('button', { name: 'Next page' }))
  await user.click(await screen.findByRole('button', { name: 'Next page' }))
  await waitFor(() =>
    expect(get).toHaveBeenCalledWith(
      '/api/auth-cooldown/records',
      expect.objectContaining({ params: expect.objectContaining({ p: 3 }) })
    )
  )

  // The list of running cooldowns has one page; page 3 of it would be empty.
  get.mockClear()
  await user.click(screen.getByRole('tab', { name: 'In cooldown' }))
  await screen.findByText('203.0.113.7')
  expect(get).toHaveBeenCalledWith(
    '/api/auth-cooldown',
    expect.objectContaining({ params: expect.objectContaining({ p: 1 }) })
  )
  expect(get).not.toHaveBeenCalledWith(
    '/api/auth-cooldown',
    expect.objectContaining({ params: expect.objectContaining({ p: 3 }) })
  )

  // Records were cleaned up while page 2 was open: page 1 is the last one.
  await user.click(screen.getByRole('tab', { name: 'Cooldown history' }))
  await screen.findByText('192.0.2.44')
  total = 12
  await user.click(screen.getByRole('button', { name: 'Next page' }))
  expect(await screen.findByText('12 records')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
})

it('closes the confirmation and reloads the list when a release fails', async () => {
  const user = userEvent.setup()
  const { get, post } = renderBoard()
  post.mockRejectedValue(new Error('The cooldown no longer exists'))
  const row = (await screen.findByText('203.0.113.7')).closest(
    'tr'
  ) as HTMLElement
  await user.click(within(row).getByRole('button', { name: 'Release' }))
  const dialog = await screen.findByRole('alertdialog')
  const calls = get.mock.calls.length
  await user.click(within(dialog).getByRole('button', { name: 'Release' }))
  await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
  await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(calls))
  expect(post).toHaveBeenCalledOnce()
})
