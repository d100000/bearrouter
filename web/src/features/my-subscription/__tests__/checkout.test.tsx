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

import { api } from '@/lib/api'

import { MySubscriptionPage } from '../index'
import type { CheckoutSearch } from '../lib/checkout-target'
import { makeOverview, makeQuote, makeSubscription } from './fixtures'
import { renderPage } from './render-page'

const PLANS = [
  { id: 2, title: 'Pro', level_rank: 2, price: 60 },
  { id: 3, title: 'Max', level_rank: 3, price: 200 },
].map(({ price, ...plan }) => ({
  plan: {
    ...plan,
    period_prices: { month: { enabled: true, price } },
    window_limits: {},
    models: [],
  },
}))

function renderSubscription(
  search: CheckoutSearch,
  balanceEnough: boolean,
  answers: Record<string, unknown> = {}
) {
  const onSearchHandled = vi.fn()
  renderPage(
    () => (
      <MySubscriptionPage
        search={search}
        onSearchHandled={onSearchHandled}
        tab='plan'
        onTabChange={vi.fn()}
      />
    ),
    {
      '/api/subscription/overview': makeOverview({
        subscription: makeSubscription(),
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
        balance_enough: balanceEnough,
      }),
      '/api/subscription/orders': { status: 'success', trade_no: 'T1' },
      ...answers,
    }
  )
  return onSearchHandled
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('pays an upgrade from a link with the balance after the terms are accepted', async () => {
  const onSearchHandled = renderSubscription({ plan: 3 }, true)

  const terms = await screen.findByRole('checkbox', {
    name: /cannot be refunded/,
  })
  expect(onSearchHandled).toHaveBeenCalled()
  const pay = screen.getByRole('button', { name: /^Pay/ })
  expect(pay).toBeDisabled()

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
  renderSubscription({ plan: 3 }, false)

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
    renderSubscription({ plan: 3 }, false, {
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
    })

    await userEvent.click(
      await screen.findByRole('checkbox', { name: /cannot be refunded/ })
    )
    await userEvent.click(screen.getByRole('button', { name: /^Pay|Continue/ }))

    expect(await screen.findByText(text)).toBeVisible()
    expect(screen.queryByText('Your subscription is active')).toBeNull()
  }
)
