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
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { proPlan } from '@/features/subscriptions/__tests__/plan-fixture'
import {
  mockApi,
  renderAdminPage,
} from '@/features/subscriptions/__tests__/render-admin-page'

import { Subscribers } from '../index'
import type { SubscriberDetailData } from '../types'

const chart = vi.hoisted(() => vi.fn((_props: { spec: unknown }) => null))
vi.mock('@visactor/react-vchart', () => ({ VChart: chart }))
vi.mock('@visactor/vchart', () => ({
  ThemeManager: {
    getTheme: () => ({}),
    registerTheme: vi.fn(),
    setCurrentTheme: vi.fn(),
  },
}))

beforeEach(() => chart.mockClear())
afterEach(() => vi.restoreAllMocks())

const detail: SubscriberDetailData = {
  user_id: 3,
  username: 'alice',
  email: 'alice@example.test',
  tags: ['loss', 'upgrade'],
  subscription_id: 9,
  plan_id: 2,
  plan_title: 'Pro',
  period: 'month',
  vip: false,
  status: 'active',
  end_time: 1_797_700_000,
  days_left: 12,
  windows: [
    { key: '5h', limit: 1_000_000, used: 900_000, ratio: 0.9, reset_at: 0 },
    { key: 'week', limit: 0, used: 900_000, ratio: 0, reset_at: 0 },
    { key: 'month', limit: 5_000_000, used: 5_000_000, ratio: 1, reset_at: 1 },
  ],
  subscription_quota: 5_000_000,
  wallet_quota: 500_000,
  cost_quota: 15_000_000,
  paid: 20,
  margin: -10,
  last_request_at: 1_797_000_000,
  start_time: 1_795_000_000,
  days_total: 30,
  paid_total: 40,
  renew_count: 1,
  upgrade_count: 0,
  balance_usage: { enabled: true, daily_limit: 0 },
  vip_end_time: 0,
  max_concurrency: 5,
  rpm: 0,
  metrics: {
    quota_utilization: 1,
    projected_exhaust_at: 0,
    window_hits: { '5h': 4, week: 0, month: 1 },
    cost_recovery: 1.5,
    wallet_share: 0.1,
    active_day_ratio: 0.9,
    peak_concurrency_ratio: 0.6,
    key_count: 2,
    ip_count: 3,
  },
  limits: {
    rate_limited: 7,
    blocked: 1,
    peak_concurrency: 3,
    hits_5h: 4,
    hits_week: 0,
    hits_month: 1,
  },
  models: [{ model: 'gpt-5', requests: 80, quota: 5_000_000, share: 1 }],
  orders: [
    {
      id: 1,
      order_type: 'renew',
      plan_id: 2,
      plan_title: 'Pro',
      from_plan_id: 0,
      period: 'month',
      money: 20,
      payment_method: 'balance',
      status: 'success',
      create_time: 1_795_000_000,
      complete_time: 1_795_000_000,
      commission_quota: 1_000_000,
    },
  ],
  model_ratios: [],
}

function setUp() {
  return mockApi({
    '/api/subscription/admin/plans': [{ plan: proPlan, active_count: 1 }],
    '/api/subscription/admin/subscribers': {
      page: 1,
      page_size: 20,
      total: 1,
      items: [detail],
    },
    '/api/subscription/admin/subscribers/3': detail,
    '/api/subscription/admin/subscribers/3/days': {
      days: [
        {
          day: '2026-12-01',
          requests: 80,
          subscription_quota: 5_000_000,
          wallet_quota: 500_000,
          cost_quota: 15_000_000,
        },
      ],
      daily_reference: 166_667,
    },
  })
}

it('sends filters and sorting from the address to the server', async () => {
  const { get } = setUp()
  renderAdminPage(
    '/subscribers',
    Subscribers,
    '/subscribers?plan=%5B%222%22%5D&tag=%5B%22loss%22%5D&loss=true&sort=margin&order=asc'
  )
  await screen.findByRole('button', { name: 'alice' })
  expect(get).toHaveBeenCalledWith('/api/subscription/admin/subscribers', {
    params: expect.objectContaining({
      p: 1,
      plan_id: 2,
      tag: 'loss',
      loss: true,
      sort: 'margin',
      order: 'asc',
    }),
  })
})

it('shows one subscriber in a dialog and resets the chosen windows', async () => {
  const user = userEvent.setup()
  const { post } = setUp()
  renderAdminPage('/subscribers', Subscribers)

  await user.click(await screen.findByRole('button', { name: 'alice' }))
  const dialog = await screen.findByRole('dialog', { name: 'alice' })
  expect(
    within(dialog).getByRole('button', { name: 'Open as page' })
  ).toHaveAttribute('href', '/subscribers/3')
  expect(await within(dialog).findByText('Cost recovery')).toBeVisible()
  expect(within(dialog).getByText('150%')).toHaveClass('text-destructive')
  expect(within(dialog).getByText('Renewal')).toBeVisible()

  const day = await within(dialog).findByRole('link', { name: '2026-12-01' })
  const start = new Date('2026-12-01T00:00:00').getTime()
  expect(day.getAttribute('href')).toContain(`startTime=${start}`)
  expect(day.getAttribute('href')).toContain('username=alice')
  await waitFor(() => expect(chart).toHaveBeenCalled())

  await user.click(
    within(dialog).getByRole('button', { name: 'Reset windows' })
  )
  const confirm = await screen.findByRole('alertdialog')
  await user.click(
    within(confirm).getByRole('checkbox', { name: 'Monthly quota' })
  )
  await user.click(
    within(confirm).getByRole('button', { name: 'Reset windows' })
  )
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/subscription/admin/subscribers/3/reset',
      { windows: ['5h', 'week'] }
    )
  )
})
