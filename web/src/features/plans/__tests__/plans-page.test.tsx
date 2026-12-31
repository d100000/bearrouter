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
import { act, cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { renderPage } from '@/features/my-subscription/__tests__/render-page'

import { PlansPage, type PlansSearch } from '../plans-page'

const PLANS = [
  { id: 1, title: 'Starter' },
  { id: 2, title: 'Pro' },
].map((summary) => ({
  plan: {
    ...summary,
    level_rank: summary.id,
    recommended: summary.id === 2,
    period_prices: {
      month: { price: summary.id * 10, enabled: true },
      year: { price: summary.id * 96, enabled: true },
    },
    window_5h_quota: 1000,
    window_week_quota: 10_000,
    window_month_quota: 40_000,
    max_concurrency: 5,
    rpm: 60,
  },
  models: ['gpt-5'],
  model_count: 1,
  payment_methods: [
    { type: 'balance', name: 'Balance' },
    { type: 'epay:alipay', name: '支付宝' },
  ],
}))

function Page() {
  const [search, setSearch] = useState<PlansSearch>({})
  return <PlansPage search={search} onSearchChange={setSearch} />
}

function openPlans(isPhone: boolean, plans: unknown[] = PLANS) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: isPhone && query === '(max-width: 767px)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  )
  renderPage(Page, { '/api/subscription/plans': plans, '/api/pricing': [] })
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** Moves the cards out of the view over its upper edge, or back into it. */
let scrollCards: (isPast: boolean) => void

beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        scrollCards = (isPast) =>
          act(() =>
            callback(
              [
                {
                  isIntersecting: !isPast,
                  boundingClientRect: { top: isPast ? -900 : 200 },
                } as IntersectionObserverEntry,
              ],
              this as unknown as IntersectionObserver
            )
          )
      }
      observe() {}
      disconnect() {}
    }
  )
})

it('sells every plan where it stands and prices them for one period', async () => {
  openPlans(false)

  const pro = await screen.findByRole('region', { name: 'Pro' })
  const starter = screen.getByRole('region', { name: 'Starter' })
  expect(pro).toHaveTextContent('$192')
  expect(starter).toHaveTextContent('$96')

  await userEvent.click(screen.getByRole('tab', { name: /Pay monthly/ }))
  expect(
    within(pro).getByRole('button', { name: 'Get Pro · $20' })
  ).toBeVisible()
  expect(
    within(starter).getByRole('button', { name: 'Get Starter · $10' })
  ).toBeVisible()
})

it('chooses the card that is pressed', async () => {
  openPlans(false)

  const starter = await screen.findByRole('button', { name: 'Show Starter' })
  expect(screen.getByRole('button', { name: 'Show Pro' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  await userEvent.click(starter)

  expect(starter).toHaveAttribute('aria-pressed', 'true')
  expect(
    screen.getByRole('region', { name: 'Included in Starter' })
  ).toBeVisible()
})

it('offers the payment in a bar only while the cards are out of view', async () => {
  openPlans(false)
  await screen.findByRole('region', { name: 'Pro' })
  const name = 'Your choice'
  expect(screen.queryByRole('region', { name })).toBeNull()

  scrollCards(true)
  const bar = within(screen.getByRole('region', { name }))
  await userEvent.click(bar.getByRole('tab', { name: 'Starter' }))
  expect(bar.getByRole('button', { name: /^Get Starter/ })).toBeVisible()

  scrollCards(false)
  expect(screen.queryByRole('region', { name })).toBeNull()
})

it('puts the discount in the title, and says when it is the best case', async () => {
  const quota = (dollars: number) => ({ window_month_quota: dollars * 500_000 })
  const monthly = PLANS.map((item, index) => ({
    ...item,
    plan: {
      ...item.plan,
      period_prices: { month: { price: (index + 1) * 10, enabled: true } },
      ...quota((index + 1) * 100),
    },
  }))
  openPlans(false, monthly)
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: '-90% on model quota',
    })
  ).toBeVisible()
  cleanup()

  openPlans(false, [
    monthly[0],
    { ...monthly[1], plan: { ...monthly[1].plan, ...quota(40) } },
  ])
  expect(
    await screen.findByRole('heading', {
      level: 1,
      name: 'Up to -90% on model quota',
    })
  ).toBeVisible()
  cleanup()

  openPlans(false)
  expect(
    await screen.findByRole('heading', { level: 1, name: 'Plans and pricing' })
  ).toBeVisible()
})

it('strikes what the same quota costs as you go, only where the plan saves', async () => {
  const month = { month: { price: 20, enabled: true } }
  const withQuota = (dollars: number) => ({
    ...PLANS[1],
    plan: {
      ...PLANS[1].plan,
      period_prices: month,
      window_month_quota: dollars * 500_000,
    },
  })
  openPlans(false, [withQuota(200)])
  const card = await screen.findByRole('region', { name: 'Pro' })
  expect(within(card).getByText('$200', { selector: 's' })).toBeVisible()
  expect(card).toHaveTextContent('-90%')
  expect(card).toHaveTextContent('Save $180')
  expect(screen.getByText(/^The struck price is/)).toBeVisible()
  cleanup()

  openPlans(false, [withQuota(15)])
  await screen.findByRole('region', { name: 'Pro' })
  expect(document.querySelector('s')).toBeNull()
  expect(screen.queryByText(/^The struck price is/)).toBeNull()
})

it('compares what differs and states once what every plan shares', async () => {
  openPlans(false, [
    PLANS[0],
    { ...PLANS[1], plan: { ...PLANS[1].plan, rpm: 120 } },
  ])

  const table = await screen.findByRole('table', { name: 'Subscription plans' })
  expect(
    within(table).getByRole('row', { name: 'Requests per minute 60 120' })
  ).toBeVisible()
  expect(
    within(table).queryByRole('rowheader', { name: 'Concurrent requests' })
  ).toBeNull()
  expect(within(table).getByText('Concurrent requests: 5')).toBeVisible()
  expect(within(table).getByText('All 1 models included')).toBeVisible()
})

it.each([false, true])(
  'measures a higher plan by the lowest one and says that nothing is charged later (phone: %s)',
  async (isPhone) => {
    const pro = {
      ...PLANS[1].plan,
      window_5h_quota: 4000,
      window_week_quota: 50_000,
      window_month_quota: 160_000,
    }
    openPlans(isPhone, [PLANS[0], { ...PLANS[1], plan: pro }])

    expect(await screen.findAllByText('4× the quota of Starter')).toHaveLength(
      1
    )
    expect(screen.queryByText(/the quota of Pro/)).toBeNull()
    // Beside every button that leads to a payment.
    expect(
      screen.getAllByText('No automatic charge when it ends')
    ).toHaveLength(isPhone ? 1 : 2)
  }
)

it('names the ways to pay that are open', async () => {
  openPlans(false)

  const methods = await screen.findByRole('list', { name: 'Payment methods' })
  expect(
    within(methods)
      .getAllByRole('listitem')
      // The icon before the name carries a hidden title of its own.
      .map((item) => item.lastChild?.textContent)
  ).toEqual(['Balance', 'Alipay'])
})

it('keeps the way to the payment in reach on a phone', async () => {
  openPlans(true)

  await userEvent.click(await screen.findByRole('radio', { name: /Starter/ }))

  expect(screen.getByRole('radio', { name: /Starter/ })).toBeChecked()
  expect(
    screen.getByRole('button', { name: 'Go to payment Starter' })
  ).toBeVisible()
  expect(screen.queryByText('All plans compared')).toBeNull()
})
