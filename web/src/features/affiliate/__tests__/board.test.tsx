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
import type { ComponentProps } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { api } from '@/lib/api'
import { formatQuota } from '@/lib/format'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { AffiliateBoard } from '../index'

// The rules link needs no router here: it is rendered as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: (
    props: ComponentProps<'a'> & { to: string; params?: { section: string } }
  ) => {
    const { to, params, ...anchor } = props
    return (
      <a {...anchor} href={to.replace('$section', params?.section ?? '')} />
    )
  },
}))

const totals = {
  inviters: 2,
  invitees: 4,
  invitee_consumed: 70000000,
  commission_total: 2500000,
}

const inviters = [
  {
    id: 12,
    username: 'wide_inviter',
    display_name: 'Wide',
    status: 1,
    aff_quota: 1500000,
    affiliate: {
      level_id: 0,
      level_name: '',
      level_locked: false,
      custom_ratio: 100,
      ratio: 100,
      invitee_consumed: 20000000,
      commission_total: 2000000,
      invite_count: 3,
    },
  },
  {
    id: 11,
    username: 'big-inviter',
    display_name: '',
    status: 2,
    aff_quota: 0,
    affiliate: {
      level_id: 2,
      level_name: 'Silver',
      level_locked: true,
      custom_ratio: null,
      ratio: 10,
      invitee_consumed: 50000000,
      commission_total: 500000,
      invite_count: 1,
    },
  },
]

const invitees = [
  {
    id: 21,
    username: 'wide-a',
    display_name: '',
    status: 1,
    used_quota: 20000000,
    created_at: 1797000000,
    tracked: true,
    commission: 2000000,
    settled_at: 1797700000,
  },
  {
    id: 24,
    username: 'wide-late',
    display_name: '',
    status: 1,
    used_quota: 300000,
    created_at: 1797760000,
    tracked: false,
    commission: 0,
    settled_at: 0,
  },
]

type BoardOptions = {
  rows?: typeof inviters
  total?: number
  enabled?: boolean
  /** The inviter list fails this many times before it loads. */
  failures?: number
}

function renderBoard(options: BoardOptions = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  let failures = options.failures ?? 0
  const get = vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/affiliate/totals') {
      return { data: { success: true, data: totals } }
    }
    if (url === '/api/affiliate/inviters') {
      if (failures > 0) {
        failures--
        throw new Error('list unavailable')
      }
      const items = options.rows ?? inviters
      return {
        data: {
          success: true,
          data: { total: options.total ?? items.length, items },
        },
      }
    }
    if (url === '/api/affiliate/inviters/12/invitees') {
      return {
        data: {
          success: true,
          data: { total: invitees.length, items: invitees },
        },
      }
    }
    if (url === '/api/user/aff/commission') {
      return {
        data: {
          success: true,
          data: {
            enabled: options.enabled ?? true,
            auto_upgrade: true,
            basis: 'consumption',
            default_ratio: 1,
            levels: [
              {
                id: 2,
                name: 'Silver',
                ratio: 10,
                min_consumed: 0,
                min_invites: 0,
              },
            ],
            ...inviters[1].affiliate,
          },
        },
      }
    }
    throw new Error(`unexpected request: ${url}`)
  })
  const put = vi
    .spyOn(api, 'put')
    .mockResolvedValue({ data: { success: true, data: inviters[1].affiliate } })
  render(
    <QueryClientProvider client={client}>
      <AffiliateBoard />
      <Toaster />
    </QueryClientProvider>
  )
  const listCalls = () =>
    get.mock.calls.filter(([url]) => url === '/api/affiliate/inviters')
  return { get, put, listCalls }
}

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.getState().auth.setUser(null)
})

it('shows the site totals and each inviter with its ratio, invitations and amounts', async () => {
  renderBoard()
  const row = (await screen.findByText('wide_inviter')).closest(
    'tr'
  ) as HTMLElement
  expect(within(row).getByText('#12 · Wide')).toBeVisible()
  expect(within(row).getByText('100%')).toBeVisible()
  expect(within(row).getByText('Own ratio')).toBeVisible()
  expect(within(row).getByText('3')).toBeVisible()
  expect(within(row).getByText(formatQuota(20000000))).toBeVisible()
  expect(within(row).getByText(formatQuota(2000000))).toBeVisible()
  expect(within(row).getByText(formatQuota(1500000))).toBeVisible()
  expect(within(row).queryByText('Disabled')).toBeNull()
  // The amounts have columns of their own, so the ratio cell leaves them out.
  expect(within(row).queryByText(/Invitee spending/)).toBeNull()

  // A disabled inviter is marked: it earns nothing while disabled.
  const disabled = screen.getByText('big-inviter').closest('tr') as HTMLElement
  expect(within(disabled).getByText('Disabled')).toBeVisible()
  expect(within(disabled).getByText('Silver')).toBeVisible()
  expect(within(disabled).getByLabelText('Level locked')).toBeVisible()

  const summary = screen.getByRole('region', { name: 'Commission totals' })
  await waitFor(() =>
    expect(within(summary).getByText(formatQuota(2500000))).toBeVisible()
  )
  expect(within(summary).getByText('Inviters')).toBeVisible()
  expect(within(summary).getByText('2')).toBeVisible()
  expect(within(summary).getByText('4')).toBeVisible()
  expect(within(summary).getByText(formatQuota(70000000))).toBeVisible()
})

it('searching and changing the order reload the list from its first page', async () => {
  const user = userEvent.setup()
  const { listCalls } = renderBoard({ total: 45 })
  await screen.findByText('wide_inviter')
  expect(listCalls().at(-1)?.[1]?.params).toMatchObject({
    keyword: '',
    sort: 'commission',
    p: 1,
    page_size: 20,
  })

  await user.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() =>
    expect(listCalls().at(-1)?.[1]?.params).toMatchObject({ p: 2 })
  )
  await screen.findByText('wide_inviter')

  await user.type(screen.getByLabelText('User'), '  wide_ ')
  await user.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() =>
    expect(listCalls().at(-1)?.[1]?.params).toMatchObject({
      keyword: 'wide_',
      p: 1,
    })
  )
  await screen.findByText('wide_inviter')

  await user.click(screen.getByRole('button', { name: 'Next page' }))
  await waitFor(() =>
    expect(listCalls().at(-1)?.[1]?.params).toMatchObject({ p: 2 })
  )
  await user.selectOptions(screen.getByLabelText('Sort by'), 'invites')
  await waitFor(() =>
    expect(listCalls().at(-1)?.[1]?.params).toMatchObject({
      keyword: 'wide_',
      sort: 'invites',
      p: 1,
    })
  )
})

it('opening an inviter lists its invitees and marks the ones not counted yet', async () => {
  const user = userEvent.setup()
  const { get } = renderBoard()
  await screen.findByText('wide_inviter')
  await user.click(
    screen.getByRole('button', { name: 'View the invitees of wide_inviter' })
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Accounts invited by wide_inviter',
  })
  const counted = (await within(dialog).findByText('wide-a')).closest(
    'tr'
  ) as HTMLElement
  expect(within(counted).getByText(formatQuota(20000000))).toBeVisible()
  expect(within(counted).getByText(formatQuota(2000000))).toBeVisible()
  expect(within(counted).queryByText('Not counted yet')).toBeNull()
  const late = within(dialog)
    .getByText('wide-late')
    .closest('tr') as HTMLElement
  expect(within(late).getByText('Not counted yet')).toBeVisible()
  expect(get).toHaveBeenCalledWith('/api/affiliate/inviters/12/invitees', {
    params: { p: 1, page_size: 20 },
  })
})

it('saving the commission settings of an inviter reloads the list', async () => {
  const user = userEvent.setup()
  const { put, listCalls } = renderBoard()
  await screen.findByText('big-inviter')
  await user.click(
    screen.getByRole('button', { name: 'Commission settings of big-inviter' })
  )
  const dialog = await screen.findByRole('dialog', {
    name: 'Commission settings',
  })
  expect(dialog).toHaveTextContent('big-inviter')
  const calls = listCalls().length
  await user.click(within(dialog).getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(put).toHaveBeenCalledExactlyOnceWith('/api/user/11/affiliate', {
      level_id: 2,
      level_locked: true,
      custom_ratio: null,
    })
  )
  expect(await screen.findByText('Commission settings saved')).toBeVisible()
  await waitFor(() => expect(listCalls().length).toBeGreaterThan(calls))
})

it('an empty list says how accounts get here, and an empty search says so', async () => {
  const user = userEvent.setup()
  renderBoard({ rows: [] })
  expect(await screen.findByText('No inviters yet')).toBeVisible()
  await user.type(screen.getByLabelText('User'), 'nobody')
  await user.click(screen.getByRole('button', { name: 'Search' }))
  expect(await screen.findByText('No inviter matches the search')).toBeVisible()
  expect(screen.queryByText('No inviters yet')).toBeNull()
})

it('a list that fails to load can be loaded again', async () => {
  const user = userEvent.setup()
  renderBoard({ failures: 1 })
  await user.click(await screen.findByRole('button', { name: 'Retry' }))
  expect(await screen.findByText('wide_inviter')).toBeVisible()
})

it('tells when the commission is off and links the rules for the root user only', async () => {
  useAuthStore
    .getState()
    .auth.setUser({ id: 1, username: 'admin', role: ROLE.ADMIN })
  renderBoard({ enabled: false })
  expect(
    await screen.findByText(
      'The commission is switched off, so inviters are not being paid.'
    )
  ).toBeVisible()
  expect(screen.queryByText('Commission rules')).toBeNull()

  useAuthStore
    .getState()
    .auth.setUser({ id: 1, username: 'root', role: ROLE.SUPER_ADMIN })
  // The project's link buttons keep the button role on the anchor.
  expect(
    await screen.findByRole('button', { name: 'Commission rules' })
  ).toHaveAttribute('href', '/system-settings/billing/commission')
})
