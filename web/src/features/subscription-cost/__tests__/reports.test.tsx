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
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { SubscriptionAnalytics } from '@/features/subscription-analytics'
import type { AnalyticsReport } from '@/features/subscription-analytics/types'
import {
  mockApi,
  renderAdminPage,
} from '@/features/subscriptions/__tests__/render-admin-page'

import { SubscriptionCost } from '../index'
import type { CostReport } from '../types'

vi.mock('@visactor/react-vchart', () => ({ VChart: () => null }))
vi.mock('@visactor/vchart', () => ({
  ThemeManager: {
    getTheme: () => ({}),
    registerTheme: vi.fn(),
    setCurrentTheme: vi.fn(),
  },
}))

afterEach(() => vi.restoreAllMocks())

const cost: CostReport = {
  scale: {
    active_subscriptions: 12,
    mrr: 240,
    plans: [{ plan_id: 1, title: 'Pro', active: 12, share: 1 }],
  },
  cost: {
    total: 90,
    per_user: 7.5,
    unknown_requests: 4,
    by_plan: [{ id: 1, name: 'Pro', cost: 90, share: 1 }],
    by_model: [{ id: 0, name: 'gpt-5', cost: 90, share: 1 }],
    by_channel: null,
    trend: [{ day: '2026-12-01', cost: 3, revenue: 8 }],
  },
  margin: {
    revenue: 80,
    cost: 90,
    commission: 5,
    margin: -15,
    margin_rate: -0.1875,
    plans: [
      {
        plan_id: 1,
        title: 'Pro',
        period: 'month',
        revenue: 80,
        cost: 90,
        commission: 5,
        margin: -15,
        margin_rate: -0.1875,
      },
    ],
    wallet: { revenue: 10, cost: 6, margin: 4 },
    vip: { revenue: 5, fee: 9, cost: 4, margin: 10 },
  },
  utilization: {
    buckets: [{ label: '0-20%', users: 12 }],
    hit_5h: 0.25,
    hit_week: 0,
    hit_month: 0,
  },
  risk: {
    loss_users: [
      {
        user_id: 3,
        username: 'alice',
        plan_title: 'Pro',
        paid: 20,
        cost: 35,
        loss: 15,
      },
    ],
    loss_plans: null,
    top_channel: { name: 'Main', share: 0.91 },
    rate_limited_users: null,
  },
}

const analytics: AnalyticsReport = {
  growth: {
    new: 5,
    renew: 4,
    upgrade: 3,
    convert: 2,
    churn: 1,
    trend: [
      { day: '2026-12-01', new: 5, renew: 4, upgrade: 3, convert: 2, churn: 1 },
    ],
    plans: [{ plan_id: 1, title: 'Pro', net: 4 }],
  },
  expiry: {
    in_7_days: 1,
    in_30_days: 8,
    renewal_rate: 0.62,
    users: [
      {
        user_id: 3,
        username: 'alice',
        plan_title: 'Pro',
        end_time: 1_797_700_000,
        days_left: 5,
      },
    ],
  },
  revenue: {
    total: 80,
    margin: -15,
    per_user: 6,
    trend: [{ day: '2026-12-01', revenue: 8, margin: -2 }],
    periods: [{ period: 'month', revenue: 80, share: 1 }],
  },
  conclusions: [
    {
      level: 'critical',
      code: 'plan_negative_margin',
      params: { plan: 'Pro', rate: '-18.8%' },
    },
  ],
}

it('shows the cost board and loads another range on demand', async () => {
  const user = userEvent.setup()
  const { get } = mockApi({ '/api/subscription/admin/cost': cost })
  renderAdminPage('/subscription-cost', SubscriptionCost)

  expect(await screen.findByText('Main carries 91% of the cost.')).toBeVisible()
  expect(screen.getByRole('link', { name: 'alice' })).toHaveAttribute(
    'href',
    '/subscribers/3'
  )
  await user.click(screen.getByRole('tab', { name: '7 days' }))
  await waitFor(() =>
    expect(get).toHaveBeenLastCalledWith('/api/subscription/admin/cost', {
      params: { days: 7 },
    })
  )
})

it('words the conclusions and keeps a negative margin negative', async () => {
  const user = userEvent.setup()
  mockApi({ '/api/subscription/admin/analytics': analytics })
  renderAdminPage('/subscription-analytics', SubscriptionAnalytics)

  expect(
    await screen.findByText(
      'The margin rate of "Pro" is -18.8%. Check its price and quota.'
    )
  ).toBeVisible()
  expect(screen.getByText('62%')).toBeVisible()
  // The second chart is the revenue; its table shows the plotted values.
  await user.click(screen.getAllByRole('button', { name: 'View as table' })[1])
  expect(screen.getByText('-$2')).toBeVisible()
})
