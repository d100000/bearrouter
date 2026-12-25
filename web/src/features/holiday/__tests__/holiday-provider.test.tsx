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

import { useHolidayStore } from '@/stores/holiday-store'

import { HolidayPile, HolidayProvider, useHolidayScene } from '..'
import type { HolidayArea } from '../types'

const NOW = new Date('2026-12-26T20:00:00Z')
const HOUR = 3600

function Theme() {
  return <output>{useHolidayScene().theme ?? 'standard'}</output>
}

function renderPage(area: HolidayArea) {
  const at = NOW.getTime() / 1000
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(['status'], {
    holiday: {
      amount: 'normal',
      parts: ['pile'],
      areas: ['public', 'console'],
      themes: [
        { theme: 'christmas', at: at - HOUR },
        { theme: 'newyear', at: at + 4 * HOUR },
      ],
    },
  })
  const { container } = render(
    <QueryClientProvider client={client}>
      <HolidayProvider area={area}>
        <Theme />
        <h1>
          <HolidayPile kind='text' />
          Plans
        </h1>
      </HolidayProvider>
    </QueryClientProvider>
  )
  return {
    getTheme: () => container.querySelector('output')?.textContent,
    getCanvas: () => container.querySelector('canvas'),
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
  useHolidayStore.setState({ hidden: false })
})

test('a page of a chosen area shows the theme that is due', () => {
  const page = renderPage('public')

  expect(page.getTheme()).toBe('christmas')
  expect(page.getCanvas()).toHaveAttribute('aria-hidden', 'true')
})

test('other areas keep the standard style', () => {
  const page = renderPage('admin')

  expect(page.getTheme()).toBe('standard')
  expect(page.getCanvas()).toBeNull()
})

test('an open page changes its theme when the next one is due', () => {
  const page = renderPage('public')

  act(() => vi.advanceTimersByTime(3.9 * HOUR * 1000))
  expect(page.getTheme()).toBe('christmas')

  act(() => vi.advanceTimersByTime(0.2 * HOUR * 1000))
  // The old pictures fade out first.
  act(() => vi.advanceTimersByTime(1000))
  expect(page.getTheme()).toBe('newyear')
})

test('a person can turn the decoration off', () => {
  const page = renderPage('console')

  act(() => useHolidayStore.getState().setHidden(true))
  act(() => vi.advanceTimersByTime(1000))

  expect(page.getTheme()).toBe('standard')
  expect(page.getCanvas()).toBeNull()
})
