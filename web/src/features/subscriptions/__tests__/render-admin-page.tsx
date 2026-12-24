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
  createRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

import { api } from '@/lib/api'

type Answer = unknown | ((params: Record<string, unknown>) => unknown)

/** Answer the listed endpoints with `data`; anything else fails like a 404. */
export function mockApi(answers: Record<string, Answer>) {
  const answer = async (
    url: string,
    config?: { params?: Record<string, unknown> }
  ) => {
    if (!(url in answers)) throw new Error(`Unexpected request: ${url}`)
    const value = answers[url]
    return {
      data: {
        success: true,
        data: typeof value === 'function' ? value(config?.params ?? {}) : value,
      },
    }
  }
  const done = async () => ({ data: { success: true } })
  return {
    get: vi.spyOn(api, 'get').mockImplementation(answer as typeof api.get),
    put: vi.spyOn(api, 'put').mockImplementation(done as typeof api.put),
    post: vi.spyOn(api, 'post').mockImplementation(done as typeof api.post),
    patch: vi.spyOn(api, 'patch').mockImplementation(done as typeof api.patch),
  }
}

/** Render a page at its real route id, with room for the pages it links to. */
export function renderAdminPage(
  path: string,
  component: () => ReactNode,
  entry = path
) {
  const root = createRootRoute()
  const authenticated = createRoute({
    getParentRoute: () => root,
    id: '_authenticated',
  })
  const page = createRoute({
    getParentRoute: () => authenticated,
    path: `${path}/`,
    component,
    validateSearch: (search: Record<string, unknown>) => search,
  })
  const router = createRouter({
    routeTree: root.addChildren([authenticated.addChildren([page])]),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
          },
        })
      }
    >
      <RouterProvider router={router as never} />
    </QueryClientProvider>
  )
  return router
}
