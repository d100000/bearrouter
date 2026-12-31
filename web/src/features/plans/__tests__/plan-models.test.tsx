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
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { PlanModels } from '../components/plan-models'
import type { PublicPlan } from '../types'

const VENDORS = [
  { id: 1, name: 'Acme' },
  { id: 2, name: 'Globex' },
]

// A later model costs more, so the month is good for fewer tasks.
const NAMES = [
  'acme-1',
  'acme-2',
  'acme-3',
  'acme-4',
  'acme-5',
  'acme-6',
  'globex-1',
  'globex-2',
  'globex-3',
  'globex-4',
  'lone-1',
  'lone-2',
]

function plan(models: string[]): PublicPlan {
  return {
    plan: {
      id: 1,
      title: 'Pro',
      i18n: null,
      level_rank: 1,
      recommended: false,
      enabled: true,
      sort_order: 1,
      period_prices: { month: { price: 20, enabled: true } },
      window_5h_quota: 0,
      window_week_quota: 0,
      window_month_quota: 500000 * 100,
      max_concurrency: 0,
      rpm: 0,
      all_models: false,
      models,
    },
    models,
    model_count: models.length,
  }
}

/** Renders the models of a plan against the site's prices and model order. */
function openModels(options: {
  models?: string[]
  recommended?: string[]
  namesOnly?: boolean
}) {
  const pricing = {
    success: true,
    data: NAMES.map((name, index) => {
      const vendor = VENDORS.find((item) =>
        name.startsWith(item.name.toLowerCase())
      )
      return {
        id: index + 1,
        model_name: name,
        vendor_id: vendor?.id,
        quota_type: 0,
        model_ratio: index + 1,
        completion_ratio: 1,
        enable_groups: ['default'],
      }
    }),
    vendors: VENDORS,
    group_ratio: { default: 1 },
    usable_group: {},
    supported_endpoint: {},
    auto_groups: [],
    model_order: {
      recommended: options.recommended ?? [],
      requests: ['globex-2', 'acme-3'],
      tokens: [],
    },
  }
  vi.spyOn(api, 'get').mockImplementation(async (url: string) => ({
    data:
      url.split('?')[0] === '/api/pricing'
        ? pricing
        : { success: true, data: null },
  }))
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <PlanModels
        item={plan(options.models ?? NAMES)}
        namesOnly={options.namesOnly}
      />
    </QueryClientProvider>
  )
}

const shownModels = () =>
  screen.getAllByRole('rowheader').map((cell) => cell.textContent)

afterEach(() => {
  vi.restoreAllMocks()
})

it('opens on the six most requested models when no order is recommended', async () => {
  openModels({})

  expect(await screen.findByRole('tab', { name: 'Popular' })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  expect(shownModels()).toEqual([
    'globex-2',
    'acme-3',
    'acme-1',
    'acme-2',
    'acme-4',
    'acme-5',
  ])
})

it('puts the models the site recommends first', async () => {
  openModels({ recommended: ['lone-2'] })

  await screen.findByRole('tab', { name: 'Popular' })
  expect(shownModels()[0]).toBe('lone-2')
})

it('shows the models of one maker when its tab is chosen', async () => {
  openModels({})

  await userEvent.click(await screen.findByRole('tab', { name: /^Globex/ }))

  expect(screen.getByRole('tab', { name: /^Globex/ })).toHaveAttribute(
    'aria-selected',
    'true'
  )
  expect(shownModels()).toEqual([
    'globex-2',
    'globex-1',
    'globex-3',
    'globex-4',
  ])
})

it('gathers the models without a maker under their own tab', async () => {
  openModels({})

  await userEvent.click(await screen.findByRole('tab', { name: /^Other/ }))

  expect(shownModels()).toEqual(['lone-1', 'lone-2'])
})

it('searches every model, whichever tab was open', async () => {
  openModels({})
  await userEvent.click(await screen.findByRole('tab', { name: /^Globex/ }))

  await userEvent.type(
    screen.getByRole('searchbox', { name: 'Search models' }),
    'LONE'
  )

  expect(shownModels()).toEqual(['lone-1', 'lone-2'])
  expect(screen.queryByRole('tab', { selected: true })).toBeNull()
})

it('finds models by the name of their maker', async () => {
  openModels({})

  await userEvent.type(
    await screen.findByRole('searchbox', { name: 'Search models' }),
    'globex'
  )

  expect(shownModels()).toHaveLength(4)
})

it('says so when the search finds no model', async () => {
  openModels({})

  await userEvent.type(
    await screen.findByRole('searchbox', { name: 'Search models' }),
    'nothing-like-it'
  )

  expect(screen.getByText('No matching models')).toBeVisible()
  expect(screen.queryByRole('table')).toBeNull()
})

it('leaves the search when a tab is chosen', async () => {
  openModels({})
  const search = await screen.findByRole('searchbox', {
    name: 'Search models',
  })
  await userEvent.type(search, 'lone')

  await userEvent.click(screen.getByRole('tab', { name: 'Popular' }))

  expect(search).toHaveValue('')
  expect(shownModels()).toHaveLength(6)
})

it('orders by a column: most first, then least, then as before', async () => {
  openModels({})
  const column = await screen.findByRole('columnheader', {
    name: 'Coding tasks',
  })
  const toggle = screen.getByRole('button', { name: 'Coding tasks' })
  expect(column).toHaveAttribute('aria-sort', 'none')

  await userEvent.click(toggle)
  expect(column).toHaveAttribute('aria-sort', 'descending')
  expect(shownModels()[0]).toBe('acme-1')

  await userEvent.click(toggle)
  expect(column).toHaveAttribute('aria-sort', 'ascending')
  expect(shownModels()[0]).toBe('globex-2')

  await userEvent.click(toggle)
  expect(column).toHaveAttribute('aria-sort', 'none')
  expect(shownModels()[0]).toBe('globex-2')
})

it('shows ten rows of a longer view until all are asked for', async () => {
  openModels({})
  await userEvent.click(await screen.findByRole('tab', { name: /^All/ }))
  expect(shownModels()).toHaveLength(10)

  await userEvent.click(
    screen.getByRole('button', { name: 'Show all 12 models' })
  )

  expect(shownModels()).toHaveLength(12)
  expect(screen.getByRole('button', { name: 'Show fewer' })).toBeVisible()
})

it('lists a plan of few models in full, without tabs or a search', async () => {
  openModels({ models: ['acme-1', 'globex-1', 'lone-1'] })

  expect(await screen.findByRole('table')).toBeVisible()
  expect(shownModels()).toEqual(['acme-1', 'globex-1', 'lone-1'])
  expect(screen.queryByRole('tab')).toBeNull()
  expect(screen.queryByRole('searchbox')).toBeNull()
})

it('lists the names alone where the numbers are left out', async () => {
  openModels({ namesOnly: true })

  expect(await screen.findByText('globex-2')).toBeVisible()
  expect(screen.queryByRole('table')).toBeNull()
  expect(screen.queryByRole('tab')).toBeNull()
  expect(screen.getAllByRole('listitem')).toHaveLength(8)
})
