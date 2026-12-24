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
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import {
  makeOverview,
  makeSubscription,
} from '@/features/my-subscription/__tests__/fixtures'
import { renderPage } from '@/features/my-subscription/__tests__/render-page'
import type { SubscriptionOverview } from '@/features/my-subscription/types'
import { useAuthStore } from '@/stores/auth-store'

import { UserOverview } from '..'

function renderOverview(
  overview: Partial<SubscriptionOverview>,
  keys: { id: number; name: string; key: string; status: number }[] = []
) {
  renderPage(() => <UserOverview />, {
    '/api/subscription/overview': makeOverview(overview),
    '/api/subscription/plans': [],
    '/api/subscription/usage/days': [
      {
        day: '2026-12-24',
        requests: 3,
        subscription_quota: 500_000,
        wallet_quota: 250_000,
      },
    ],
    '/api/token/': { items: keys, total: keys.length },
    '/api/token/1/key': { key: 'secret' },
  })
}

beforeEach(() => {
  localStorage.clear()
  useAuthStore.getState().auth.setUser({ id: 5, username: 'user', role: 1 })
})

afterEach(() => {
  vi.restoreAllMocks()
  useAuthStore.getState().auth.setUser(null)
  localStorage.clear()
})

it('opens the plans after the default key was copied', async () => {
  const user = userEvent.setup()
  renderOverview({}, [{ id: 1, name: 'default', key: 'ab****yz', status: 1 }])

  await user.click(await screen.findByRole('button', { name: 'Copy key' }))

  expect(await screen.findByText('No plans are on sale')).toBeVisible()
  expect(await navigator.clipboard.readText()).toBe('sk-secret')
  expect(
    screen.queryByRole('button', { name: 'Copy key' })
  ).not.toBeInTheDocument()
})

it('offers to create a key when every key was deleted', async () => {
  renderOverview({
    onboarding: { has_key: false, has_subscription: false, has_request: false },
  })

  await userEvent.click(
    await screen.findByRole('button', { name: 'Create key' })
  )

  expect(
    await screen.findByRole('dialog', { name: 'Create API Key' })
  ).toBeVisible()
})

it("shows today's usage and no buttons to act in normal use", async () => {
  renderOverview({
    subscription: makeSubscription(),
    onboarding: { has_key: true, has_subscription: true, has_request: true },
  })

  expect(await screen.findByText('$1.5')).toBeVisible()
  expect(
    screen.queryByText('Three steps to your first request')
  ).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Upgrade' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Renew' })).toBeNull()
})
