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
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

import type { User } from '../../types'
import { UserAffiliateDialog } from '../dialogs/user-affiliate-dialog'
import { UserCommissionCell } from '../user-commission-cell'

const base: User = {
  id: 7,
  username: 'inviter',
  display_name: '',
  quota: 0,
  used_quota: 0,
  request_count: 0,
  group: 'default',
  status: 1,
  role: 1,
  aff_count: 3,
}

const affiliate: NonNullable<User['affiliate']> = {
  level_id: 2,
  level_name: 'Silver',
  level_locked: false,
  custom_ratio: null,
  ratio: 10,
  invitee_consumed: 0,
  commission_total: 0,
}

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: {
      success: true,
      data: {
        enabled: true,
        auto_upgrade: true,
        basis: 'consumption',
        default_ratio: 1,
        levels: [
          { id: 1, name: 'Bronze', ratio: 5, min_consumed: 0, min_invites: 0 },
          { id: 2, name: 'Silver', ratio: 10, min_consumed: 9, min_invites: 0 },
        ],
        ...affiliate,
      },
    },
  })
  vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true } })
})

test('the list shows the ratio in force and where it comes from', () => {
  const { rerender } = render(
    <UserCommissionCell user={{ ...base, affiliate }} />
  )
  expect(screen.getByText('10%')).toBeInTheDocument()
  expect(screen.getByText('Silver')).toBeInTheDocument()
  expect(screen.queryByLabelText('Level locked')).not.toBeInTheDocument()
  expect(screen.queryByText(/Invitee spending/)).not.toBeInTheDocument()

  rerender(
    <UserCommissionCell
      user={{
        ...base,
        affiliate: {
          ...affiliate,
          level_locked: true,
          custom_ratio: 12.5,
          ratio: 12.5,
          invitee_consumed: 500000,
          commission_total: 62500,
        },
      }}
    />
  )
  expect(screen.getByText('12.5%')).toBeInTheDocument()
  expect(screen.getByText('Own ratio')).toBeInTheDocument()
  expect(screen.getByLabelText('Level locked')).toBeInTheDocument()
  expect(screen.getByText(/Invitee spending/)).toBeInTheDocument()

  rerender(
    <UserCommissionCell
      user={{
        ...base,
        affiliate: { ...affiliate, level_id: 0, level_name: '', ratio: 1 },
      }}
    />
  )
  expect(screen.getByText('Default ratio')).toBeInTheDocument()

  // A response without the field, such as the account's own record.
  rerender(<UserCommissionCell user={base} />)
  expect(screen.getByText('—')).toBeInTheDocument()
})

test('an admin sets a ratio for one user and locks the level', async () => {
  const user = userEvent.setup()
  const onSuccess = vi.fn()
  const onOpenChange = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UserAffiliateDialog
        open
        onOpenChange={onOpenChange}
        // Seven invited accounts, three of which earned the sign-up reward.
        user={{ ...base, affiliate: { ...affiliate, invite_count: 7 } }}
        onSuccess={onSuccess}
      />
    </QueryClientProvider>
  )
  expect(
    await screen.findByText('Ratio in force after saving: 10%')
  ).toBeInTheDocument()
  // The number an invitation threshold is compared with.
  expect(screen.getByText('Invitees:').parentElement).toHaveTextContent(
    'Invitees: 7'
  )

  await user.click(
    screen.getByRole('switch', { name: 'Ratio for this user only' })
  )
  // An empty or out-of-range ratio cannot be saved.
  const save = screen.getByRole('button', { name: 'Save' })
  expect(save).toBeDisabled()
  const ratio = screen.getByRole('spinbutton', {
    name: 'Commission ratio (%)',
  })
  await user.type(ratio, '150')
  expect(save).toBeDisabled()
  expect(screen.getByText('Enter a ratio from 0 to 100')).toBeInTheDocument()
  await user.clear(ratio)
  await user.type(ratio, '12.5')
  expect(
    screen.getByText('Ratio in force after saving: 12.5%')
  ).toBeInTheDocument()
  await user.click(screen.getByRole('switch', { name: 'Lock this level' }))
  await user.click(save)

  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/user/7/affiliate', {
      level_id: 2,
      level_locked: true,
      custom_ratio: 12.5,
    })
  )
  await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1))
  expect(onOpenChange).toHaveBeenCalledWith(false)
})

test('switching the own ratio off sends none', async () => {
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <UserAffiliateDialog
        open
        onOpenChange={vi.fn()}
        user={{
          ...base,
          affiliate: { ...affiliate, custom_ratio: 30, ratio: 30 },
        }}
        onSuccess={vi.fn()}
      />
    </QueryClientProvider>
  )
  const own = await screen.findByRole('switch', {
    name: 'Ratio for this user only',
  })
  expect(own).toBeChecked()
  expect(
    screen.getByRole('spinbutton', { name: 'Commission ratio (%)' })
  ).toHaveValue(30)
  await user.click(own)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith('/api/user/7/affiliate', {
      level_id: 2,
      level_locked: false,
      custom_ratio: null,
    })
  )
})
