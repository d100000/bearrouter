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
import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useEffectsStore } from '@/stores/effects-store'

import { HolidayFall } from '../components/holiday-fall'
import { HolidayProvider } from '../components/holiday-provider'

// The engine draws on canvases, which jsdom does not have.
const stage = vi.hoisted(() => ({ started: vi.fn(), disposed: vi.fn() }))
vi.mock('../lib/stage', () => ({
  HolidayStage: class {
    constructor(_canvas: HTMLCanvasElement, options: { theme: string }) {
      stage.started(options.theme)
    }
    dispose() {
      stage.disposed()
    }
  },
}))

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(['status'], {
    holiday: {
      amount: 'normal',
      parts: ['fall'],
      areas: ['public'],
      themes: [{ theme: 'newyear', at: Date.now() / 1000 - 3600 }],
    },
  })
  return render(
    <QueryClientProvider client={client}>
      <HolidayProvider area='public'>
        <HolidayFall />
      </HolidayProvider>
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
  useEffectsStore.setState({ still: false })
})

test('the decoration is loaded only after the first screen has come to rest', async () => {
  const page = renderPage()
  expect(page.container.querySelector('canvas')).not.toBeNull()

  await vi.advanceTimersByTimeAsync(1000)
  expect(stage.started).not.toHaveBeenCalled()

  await vi.advanceTimersByTimeAsync(5000)
  expect(stage.started).toHaveBeenCalledExactlyOnceWith('newyear')

  page.unmount()
  expect(stage.disposed).toHaveBeenCalledOnce()
})

test('without motion effects the engine is not started at all, and starts when they come back', async () => {
  useEffectsStore.setState({ still: true })
  renderPage()

  await vi.advanceTimersByTimeAsync(10_000)
  expect(stage.started).not.toHaveBeenCalled()

  act(() => useEffectsStore.getState().setStill(false))
  await vi.advanceTimersByTimeAsync(10_000)
  expect(stage.started).toHaveBeenCalledExactlyOnceWith('newyear')
})
