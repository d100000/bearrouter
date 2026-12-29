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
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'

import { useEffectsStore } from '@/stores/effects-store'

import { EffectsSwitcher } from '../effects-switcher'

const HOLIDAY = {
  amount: 'normal',
  parts: ['fall'],
  areas: ['public'],
  themes: [{ theme: 'newyear', at: 0 }],
}

function renderSwitcher(options: { holiday: boolean; holidayOnly?: boolean }) {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(['status'], options.holiday ? { holiday: HOLIDAY } : {})
  render(
    <QueryClientProvider client={client}>
      <EffectsSwitcher holidayOnly={options.holidayOnly} />
    </QueryClientProvider>
  )
}

afterEach(() => {
  useEffectsStore.setState({ still: false })
  window.localStorage.clear()
})

test('turning the motion effects off is kept for this browser', async () => {
  const user = userEvent.setup()
  renderSwitcher({ holiday: true })

  await user.click(screen.getByRole('button', { name: 'Motion effects' }))
  const motion = await screen.findByRole('menuitemcheckbox', {
    name: /Motion effects/,
  })
  expect(motion).toHaveAttribute('aria-checked', 'true')
  await user.click(motion)

  expect(motion).toHaveAttribute('aria-checked', 'false')
  expect(useEffectsStore.getState().still).toBe(true)
  expect(window.localStorage.getItem('effect-preferences')).toContain(
    '"still":true'
  )
})

test('turning the motion effects on again brings them back', async () => {
  const user = userEvent.setup()
  useEffectsStore.setState({ still: true })
  renderSwitcher({ holiday: false })

  await user.click(screen.getByRole('button', { name: 'Motion effects' }))
  const motion = await screen.findByRole('menuitemcheckbox', {
    name: /Motion effects/,
  })
  expect(motion).toHaveAttribute('aria-checked', 'false')
  await user.click(motion)

  expect(motion).toHaveAttribute('aria-checked', 'true')
  expect(useEffectsStore.getState().still).toBe(false)
})

test('there is one switch, on a holiday as on any other day', async () => {
  const user = userEvent.setup()
  renderSwitcher({ holiday: true })

  await user.click(screen.getByRole('button', { name: 'Motion effects' }))

  expect(await screen.findAllByRole('menuitemcheckbox')).toHaveLength(1)
})

test('a page with nothing but holiday effects shows the switch only on a site with holidays', () => {
  renderSwitcher({ holiday: false, holidayOnly: true })
  expect(screen.queryByRole('button', { name: 'Motion effects' })).toBeNull()

  cleanup()
  renderSwitcher({ holiday: true, holidayOnly: true })
  expect(
    screen.getByRole('button', { name: 'Motion effects' })
  ).toBeInTheDocument()
})
