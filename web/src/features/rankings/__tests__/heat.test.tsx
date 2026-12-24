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
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { ModelLeaderboard } from '../components/model-leaderboard'
import { RankingsHero } from '../components/rankings-hero'

async function renderPage(includesSample: boolean) {
  const router = createRouter({
    routeTree: createRootRoute({
      component: () => (
        <main>
          <RankingsHero
            period='week'
            onPeriodChange={() => {}}
            includesSample={includesSample}
          />
          <ModelLeaderboard
            rows={[
              {
                rank: 1,
                model_name: 'model-a',
                vendor: 'Vendor A',
                category: 'all',
                total_tokens: 1200,
                share: 1,
                growth_pct: 5,
              },
            ]}
          />
        </main>
      ),
    }),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  )
  return screen.findByRole('main')
}

it('calls the figure heat and never tokens', async () => {
  const page = await renderPage(false)
  expect(page).toHaveTextContent('Heat')
  expect(page).not.toHaveTextContent(/token/i)
  expect(screen.queryByText('Includes sample data.')).toBeNull()
})

it('says when sample data is included', async () => {
  await renderPage(true)
  expect(screen.getByText('Includes sample data.')).toBeVisible()
})
