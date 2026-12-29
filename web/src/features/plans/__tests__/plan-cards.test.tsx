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
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { PlanCards } from '../components/plan-cards'
import type { PublicPlan } from '../types'

function publicPlan(id: number, title: string, quarterly: boolean): PublicPlan {
  return {
    plan: {
      id,
      title,
      i18n: null,
      level_rank: id,
      recommended: id === 2,
      enabled: true,
      sort_order: id,
      period_prices: {
        month: { price: 10 * id, enabled: true },
        quarter: { price: 24 * id, enabled: quarterly },
      },
      window_5h_quota: 500000 * 3,
      window_week_quota: 0,
      window_month_quota: 0,
      max_concurrency: 2,
      rpm: 0,
      all_models: false,
      models: ['model-a'],
    },
    models: ['model-a'],
    model_count: 1,
  }
}

const plans = [publicPlan(1, 'Starter', false), publicPlan(2, 'Pro', true)]

it('switches the period and passes it on with the chosen plan', async () => {
  const user = userEvent.setup()
  const onSelect = vi.fn()
  render(<PlanCards plans={plans} onSelect={onSelect} />)

  const pro = screen.getByRole('region', { name: 'Pro' })
  expect(within(pro).getByText('$20')).toBeVisible()
  expect(within(pro).getByText('$3')).toBeVisible()
  await user.click(screen.getByRole('tab', { name: /Pay quarterly/ }))
  expect(within(pro).getByText('$48')).toBeVisible()
  await user.click(within(pro).getByRole('button'))
  expect(onSelect).toHaveBeenCalledWith(plans[1].plan, 'quarter')

  const starter = screen.getByRole('region', { name: 'Starter' })
  expect(within(starter).queryByRole('button')).toBeNull()
  expect(
    within(starter).getByText('Not offered for this billing period')
  ).toBeVisible()
})

it('offers a renewal of the held plan and no way down', () => {
  render(
    <PlanCards
      plans={plans}
      currentPlanId={2}
      currentRank={2}
      onSelect={vi.fn()}
    />
  )

  expect(screen.getByRole('button', { name: 'Renew Pro' })).toBeVisible()
  const starter = screen.getByRole('region', { name: 'Starter' })
  expect(within(starter).queryByRole('button')).toBeNull()
  expect(
    within(starter).getByText('Downgrades are not supported')
  ).toBeVisible()
})

it('states what the monthly quota costs and the discount it comes to', () => {
  const starter = publicPlan(1, 'Starter', false)
  starter.plan.window_month_quota = 500000 * 36
  render(<PlanCards plans={[starter, plans[1]]} />)

  expect(screen.getByRole('region', { name: 'Starter' })).toHaveTextContent(
    '$10 a month buys $36 of quota-72%'
  )
  expect(
    within(screen.getByRole('region', { name: 'Pro' })).queryByText(/buys/)
  ).toBeNull()
})

it('shows only the name, the price and one sentence of each plan when compact', () => {
  const starter = publicPlan(1, 'Starter', false)
  starter.plan.subtitle = 'For occasional coding'
  starter.plan.description = 'Covers a small bug or a few unit tests.'
  const { rerender } = render(<PlanCards plans={[starter]} compact />)

  const card = () => screen.getByRole('region', { name: 'Starter' })
  expect(within(card()).getByText('$10')).toBeVisible()
  expect(within(card()).getByText('For occasional coding')).toBeVisible()
  expect(within(card()).queryByRole('term')).toBeNull()
  expect(within(card()).queryByText(/small bug/)).toBeNull()

  rerender(<PlanCards plans={[starter]} />)
  expect(within(card()).getAllByRole('term').length).toBeGreaterThan(0)
  expect(within(card()).getByText(/small bug/)).toBeVisible()
})
