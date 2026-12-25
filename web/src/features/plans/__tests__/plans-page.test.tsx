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
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it, vi } from 'vitest'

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
}))

function Page() {
  const [search, setSearch] = useState<PlansSearch>({})
  return <PlansPage search={search} onSearchChange={setSearch} />
}

function openPlans(isPhone: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: isPhone && query === '(max-width: 767px)',
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }) as unknown as MediaQueryList
  )
  renderPage(Page, { '/api/subscription/plans': PLANS, '/api/pricing': [] })
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('prices the chosen card for the chosen period', async () => {
  openPlans(false)

  expect(await screen.findByRole('button', { name: 'Get Pro' })).toBeVisible()
  const chosen = screen.getByRole('region', { name: 'Pro' })
  expect(chosen).toHaveTextContent('$192')

  await userEvent.click(screen.getByRole('tab', { name: 'Starter' }))
  const starter = screen.getByRole('region', { name: 'Starter' })
  expect(starter).toHaveTextContent('$96')

  await userEvent.click(
    within(starter).getByRole('tab', { name: 'Pay monthly' })
  )
  expect(starter).toHaveTextContent('$10')
  expect(screen.getByRole('button', { name: 'Get Starter' })).toBeVisible()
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
