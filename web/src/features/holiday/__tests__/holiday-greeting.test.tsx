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
import { act, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { useHolidayStore } from '@/stores/holiday-store'

import { HolidayCountdown, HolidayGreeting, HolidayProvider } from '..'
import {
  HOLIDAY_THEME_IDS,
  type HolidayArea,
  type HolidayStatus,
} from '../types'

const NOW = new Date('2026-12-26T20:00:00Z')
const HOUR = 3600

/** A page whose bar has the site name, as the bars of the site do. */
function renderBar(area: HolidayArea, change: Partial<HolidayStatus> = {}) {
  const at = NOW.getTime() / 1000
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(['status'], {
    holiday: {
      amount: 'normal',
      parts: [],
      areas: ['public', 'console'],
      themes: [
        { theme: 'christmas', at: at - HOUR },
        { theme: 'eid', at: at + 4 * HOUR },
        { theme: '', at: at + 8 * HOUR },
      ],
      ...change,
    },
  })
  render(
    <QueryClientProvider client={client}>
      <HolidayProvider area={area}>
        <header>
          BearRouter
          <HolidayGreeting />
        </header>
        <HolidayCountdown
          headline='Build it'
          action={<button type='button'>Go</button>}
        />
      </HolidayProvider>
    </QueryClientProvider>
  )
  return screen.getByRole('banner')
}

/** The page looks at the time again, then the old theme fades out. */
function passHours(hours: number) {
  act(() => vi.advanceTimersByTime(hours * HOUR * 1000))
  act(() => vi.advanceTimersByTime(1000))
  act(() => vi.advanceTimersByTime(1000))
}

/** Filled by the test of every theme. */
const wishes = new Set<string>()

beforeEach(() => {
  vi.useFakeTimers({ now: NOW })
})

afterEach(() => {
  vi.useRealTimers()
  useHolidayStore.setState({ hidden: false })
})

test('the bar names the holiday whose theme is on, also without falling parts', () => {
  const bar = renderBar('public')

  expect(bar).toHaveTextContent('Merry Christmas')
})

test.each(HOLIDAY_THEME_IDS)('the %s theme has a wish of its own', (theme) => {
  const at = NOW.getTime() / 1000
  const bar = renderBar('public', { themes: [{ theme, at: at - HOUR }] })

  const wish = bar.textContent.replace('BearRouter', '')
  expect(wish).toMatch(/^(Happy|Merry|Eid) /)
  wishes.add(wish)
})

test('no two holidays share a wish', () => {
  expect(wishes.size).toBe(HOLIDAY_THEME_IDS.length)
})

test('the wish follows the theme when the next holiday is due, and ends with it', () => {
  const bar = renderBar('public')

  passHours(4.1)
  expect(bar).toHaveTextContent('Eid Mubarak')
  expect(bar).not.toHaveTextContent('Merry Christmas')

  passHours(4)
  expect(bar).toHaveTextContent(/^BearRouter$/)
})

test('a site that turned the greeting off shows the name alone', () => {
  const bar = renderBar('public', { greeting: false })

  expect(bar).toHaveTextContent(/^BearRouter$/)
})

test('pages outside the chosen areas show the name alone', () => {
  const bar = renderBar('admin')

  expect(bar).toHaveTextContent(/^BearRouter$/)
})

test('a person who turned the decoration off gets no greeting either', () => {
  const bar = renderBar('console')
  expect(bar).toHaveTextContent('Merry Christmas')

  act(() => useHolidayStore.getState().setHidden(true))
  act(() => vi.advanceTimersByTime(1000))

  expect(bar).toHaveTextContent(/^BearRouter$/)
})

test('the countdown runs to the end of the holiday and leaves with it', () => {
  renderBar('public')
  const readClock = () =>
    screen.getByRole('timer', {
      name: 'Merry Christmas, The holiday ends in',
    }).textContent
  expect(readClock()).toContain('00days04hr00min00sec')
  expect(screen.getByText('Build it')).toBeVisible()

  act(() => vi.advanceTimersByTime(61_000))
  expect(readClock()).toContain('00days03hr58min59sec')

  passHours(8.1)
  expect(screen.queryByRole('timer')).toBeNull()
  // What it says goes with it, not only the clock.
  expect(screen.queryByText('Build it')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Go' })).toBeNull()
})

test('without a known end there is no countdown', () => {
  const at = NOW.getTime() / 1000
  renderBar('public', { themes: [{ theme: 'newyear', at: at - HOUR }] })

  expect(screen.queryByRole('timer')).toBeNull()
})
