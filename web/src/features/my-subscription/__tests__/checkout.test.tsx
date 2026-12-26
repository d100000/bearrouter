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

import { api } from '@/lib/api'
import { useAuthStore } from '@/stores/auth-store'

import { CheckoutPage } from '../checkout-page'
import { MySubscriptionPage } from '../index'
import type { CheckoutSearch } from '../lib/checkout-target'
import type { MySubscription } from '../types'
import { makeOverview, makeQuote, makeSubscription } from './fixtures'
import { renderPage } from './render-page'

const TERMS = { name: /cannot be refunded/ }
const PLANS = [
  { id: 2, title: 'Pro', level_rank: 2, price: 60 },
  { id: 3, title: 'Max', level_rank: 3, price: 200 },
].map(({ price, ...plan }) => ({
  plan: {
    ...plan,
    recommended: false,
    period_prices: {
      month: { enabled: true, price },
      year: { enabled: true, price: price * 10 },
    },
    window_5h_quota: 1000,
    window_week_quota: 10_000,
    window_month_quota: 40_000,
    max_concurrency: 0,
    rpm: 0,
  },
  models: ['gpt-5'],
  model_count: 1,
}))
const UPGRADE_LINK: CheckoutSearch = { action: 'upgrade', plan: 3 }

function renderSubscription(options: {
  search?: CheckoutSearch
  balanceEnough?: boolean
  subscription?: Partial<MySubscription>
  answers?: Record<string, unknown>
}) {
  const onSearchHandled = vi.fn()
  renderPage(
    () => (
      <MySubscriptionPage
        search={options.search ?? {}}
        onSearchHandled={onSearchHandled}
        tab='plan'
        onTabChange={vi.fn()}
      />
    ),
    {
      '/api/subscription/overview': makeOverview({
        subscription: makeSubscription(options.subscription),
      }),
      '/api/subscription/plans': PLANS,
      '/api/subscription/usage/days': [],
      '/api/subscription/quote': makeQuote({
        action: 'upgrade',
        plan_id: 3,
        amount: 140,
        new_price: 200,
        old_price: 60,
        remaining_periods: 1,
        balance_enough: options.balanceEnough ?? false,
      }),
      '/api/subscription/orders': { status: 'success', trade_no: 'T1' },
      ...options.answers,
    }
  )
  return onSearchHandled
}

function renderCheckout(
  search: CheckoutSearch,
  answers: Record<string, unknown> = {}
) {
  const onSearchChange = vi.fn().mockResolvedValue(undefined)
  renderPage(
    () => <CheckoutPage search={search} onSearchChange={onSearchChange} />,
    {
      '/api/subscription/overview': makeOverview(),
      '/api/subscription/plans': PLANS,
      '/api/subscription/quote': makeQuote({
        balance_enough: true,
        methods: [
          { type: 'balance', name: 'Balance' },
          { type: 'alipay', name: 'Alipay', charge: 438, currency: 'CNY' },
        ],
      }),
      '/api/subscription/orders': { status: 'success', trade_no: 'T1' },
      ...answers,
    }
  )
  return onSearchChange
}

beforeEach(() => {
  useAuthStore.getState().auth.setUser({
    id: 1,
    username: 'buyer',
    role: 1,
  } as Parameters<
    ReturnType<typeof useAuthStore.getState>['auth']['setUser']
  >[0])
})

afterEach(() => {
  useAuthStore.getState().auth.setUser(null)
  vi.restoreAllMocks()
})

it('pays an upgrade from a link with the balance once the terms are accepted', async () => {
  const onSearchHandled = renderSubscription({
    search: UPGRADE_LINK,
    balanceEnough: true,
  })

  const terms = await screen.findByRole('checkbox', TERMS)
  expect(onSearchHandled).toHaveBeenCalled()
  const pay = screen.getByRole('button', { name: /^Upgrade to Max/ })

  await userEvent.click(pay)
  expect(await screen.findByRole('alert')).toHaveTextContent(/Tick this box/)
  expect(api.post).not.toHaveBeenCalledWith(
    '/api/subscription/orders',
    expect.anything()
  )

  await userEvent.click(terms)
  await userEvent.click(pay)

  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith('/api/subscription/orders', {
      action: 'upgrade',
      plan_id: 3,
      period: 'month',
      payment_method: 'balance',
      expected_amount: 140,
      accept_terms: true,
    })
  )
})

it('preselects online payment when the balance is too low', async () => {
  renderSubscription({ search: UPGRADE_LINK })

  expect(await screen.findByRole('radio', { name: /Alipay/ })).toBeChecked()
  expect(screen.getByRole('radio', { name: /Balance/ })).toHaveAttribute(
    'aria-disabled',
    'true'
  )
})

it.each([
  { status: 'pending', text: 'Waiting for your payment' },
  { status: 'credited', text: /The amount is now in your balance/ },
])(
  'follows the created order, not a newer one, while it is $status',
  async ({ status, text }) => {
    vi.spyOn(window, 'open').mockReturnValue(null)
    renderSubscription({
      search: UPGRADE_LINK,
      answers: {
        '/api/subscription/orders': {
          status: 'pending',
          trade_no: 'T1',
          redirect_url: 'https://pay.example.test/',
          total: 2,
          items: [
            { id: 2, trade_no: 'T2', status: 'success' },
            { id: 1, trade_no: 'T1', status },
          ],
        },
      },
    })

    await userEvent.click(await screen.findByRole('checkbox', TERMS))
    await userEvent.click(
      screen.getByRole('button', { name: /^Upgrade to Max/ })
    )

    expect(await screen.findByText(text)).toBeVisible()
    expect(screen.queryByText(/^Upgraded to/)).toBeNull()
  }
)

it('offers to wait, use the balance or upgrade once a quota is used up', async () => {
  const resetAt = Math.floor(Date.now() / 1000) + 3600
  renderSubscription({
    subscription: {
      windows: [
        { key: '5h', limit: 100, used: 100, ratio: 1, reset_at: resetAt },
      ],
    },
  })

  const panel = await screen.findByRole('complementary', {
    name: 'Upgrade plan',
  })
  expect(within(panel).getByText('Your 5-hour quota is used up')).toBeVisible()
  expect(
    within(panel).getByRole('button', { name: /Wait until it refills/ })
  ).toBeVisible()
  expect(await within(panel).findByRole('checkbox', TERMS)).toBeVisible()

  await userEvent.click(
    within(panel).getByRole('button', { name: /Go on with your balance/ })
  )
  expect(await within(panel).findByRole('switch')).toBeChecked()
  expect(within(panel).queryByRole('checkbox', TERMS)).toBeNull()
})

it('sells a new plan and shows what the gateway collects', async () => {
  const onSearchChange = renderCheckout({ plan: 2, period: 'month' })

  await userEvent.click(
    await screen.findByRole('radio', { name: /Alipay.*438\.00/ })
  )
  await userEvent.click(screen.getByRole('checkbox', TERMS))
  await userEvent.click(screen.getByRole('button', { name: /^Get Pro/ }))

  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      '/api/subscription/orders',
      expect.objectContaining({ action: 'new', payment_method: 'alipay' })
    )
  )
  expect(onSearchChange).toHaveBeenCalledWith({
    plan: 2,
    period: 'month',
    order: 'T1',
  })
})

it('shows visitors the price and asks them to sign in before paying', async () => {
  useAuthStore.getState().auth.setUser(null)
  renderCheckout({ plan: 2, period: 'year' })

  expect(await screen.findByRole('button', { name: 'Sign in' })).toBeVisible()
  expect(screen.getByRole('radio', { name: /Pay yearly/ })).toBeChecked()
  expect(screen.queryByRole('checkbox', TERMS)).toBeNull()
  expect(api.post).not.toHaveBeenCalled()
})

it('sends visitors who follow an order link to sign in, once', async () => {
  useAuthStore.getState().auth.setUser(null)
  renderCheckout({ order: 'T1' })

  expect(await screen.findByText('Not Found')).toBeVisible()
  expect(api.get).not.toHaveBeenCalledWith(
    '/api/subscription/orders',
    expect.anything()
  )
})

it('hands over the address and the key when a new plan is paid', async () => {
  renderCheckout(
    { plan: 2, period: 'month', order: 'latest' },
    {
      '/api/subscription/orders': {
        total: 2,
        items: [
          { id: 2, trade_no: 'T2', order_type: 'grant', status: 'success' },
          {
            id: 1,
            trade_no: 'T1',
            order_type: 'new',
            plan_id: 2,
            plan_title: 'Pro',
            period: 'month',
            money: 60,
            payment_method: 'balance',
            status: 'success',
          },
        ],
      },
      '/api/token/': { items: [{ id: 7, key: 'abc***xyz', status: 1 }] },
    }
  )

  expect(await screen.findByText('Pro is active')).toBeVisible()
  expect(await screen.findByText('sk-abc***xyz')).toBeInTheDocument()
})

it('offers the plan cards to someone without a subscription', async () => {
  renderSubscription({
    answers: { '/api/subscription/overview': makeOverview() },
  })

  await userEvent.click(await screen.findByRole('tab', { name: 'Max' }))
  const chosen = screen.getByRole('region', { name: 'Max' })
  expect(chosen).toHaveTextContent('$200')
  expect(
    within(chosen).getByRole('tab', { name: 'Pay monthly' })
  ).toHaveAttribute('aria-selected', 'true')
  await userEvent.click(within(chosen).getByRole('tab', { name: /yearly/ }))

  expect(chosen).toHaveTextContent('$2,000')
  expect(within(chosen).getByRole('button', { name: 'Get Max' })).toBeVisible()
})

it('shows the held plan as a card with the terms that were bought', async () => {
  renderSubscription({ subscription: { models: ['a', 'b', 'c'] } })

  const models = await screen.findByText('Models included')
  expect(models.nextElementSibling).toHaveTextContent('3')
  expect(screen.getByText('Pro')).toBeVisible()
  expect(screen.getByText('20 days left')).toBeVisible()
})
