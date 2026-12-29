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
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useEffectsStore } from '@/stores/effects-store'
import { useHolidayStore } from '@/stores/holiday-store'

import { HolidayPile, HolidayProvider, useHolidayScene } from '..'
import type { HolidayArea } from '../types'

const NOW = new Date('2026-12-26T20:00:00Z')
const HOUR = 3600

function Theme() {
  const scene = useHolidayScene()
  return (
    <output data-dust={scene.dust} data-amount={scene.amount}>
      {scene.theme ?? 'standard'}
    </output>
  )
}

function renderPage(area: HolidayArea, lighter = false) {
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
      <HolidayProvider area={area} lighter={lighter}>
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
    getDust: () => container.querySelector('output')?.dataset.dust,
    getAmount: () => container.querySelector('output')?.dataset.amount,
    getCanvas: () => container.querySelector('canvas'),
  }
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
  useHolidayStore.setState({ hidden: false })
  useEffectsStore.setState({ still: false })
})

test('a page of a chosen area shows the theme that is due', () => {
  const page = renderPage('public')

  expect(page.getTheme()).toBe('christmas')
  expect(page.getCanvas()).toHaveAttribute('aria-hidden', 'true')
})

test('without effects a page keeps the theme and its colours on the bear, and nothing gathers on it', () => {
  const page = renderPage('public')
  expect(page.getCanvas()).not.toBeNull()

  act(() => useEffectsStore.getState().setStill(true))

  expect(page.getTheme()).toBe('christmas')
  expect(page.getDust()).toBe('true')
  expect(page.getCanvas()).toBeNull()
})

test('a page with a picture of its own gets one step less of what falls', () => {
  expect(renderPage('public').getAmount()).toBe('normal')
  cleanup()

  expect(renderPage('public', true).getAmount()).toBe('few')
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
