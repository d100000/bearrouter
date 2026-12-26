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
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import type { PricingModel } from '@/features/pricing/types'
import { api } from '@/lib/api'

import { RequestExample } from '../request-example'

const models = ['gpt-5', 'gemini-2.5-flash'].map(
  (name) => ({ model_name: name }) as PricingModel
)

function renderExample(shown: PricingModel[]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <RequestExample models={shown} />
    </QueryClientProvider>
  )
}

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: {} } })
})

afterEach(() => {
  vi.restoreAllMocks()
  window.localStorage.clear()
})

test('the request follows the chosen model and language', async () => {
  const user = userEvent.setup()
  renderExample(models)
  expect(screen.getByRole('tabpanel')).toHaveTextContent('model="gpt-5"')

  await user.click(screen.getByRole('button', { name: 'gemini-2.5-flash' }))
  await user.click(screen.getByRole('tab', { name: 'cURL' }))

  expect(
    screen.getByRole('button', { name: 'gemini-2.5-flash' })
  ).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByRole('tabpanel')).toHaveTextContent(
    '"model": "gemini-2.5-flash"'
  )
})

test('pressing the chosen model again keeps it', async () => {
  const user = userEvent.setup()
  renderExample(models)

  await user.click(screen.getByRole('button', { name: 'gpt-5' }))

  expect(screen.getByRole('button', { name: 'gpt-5' })).toHaveAttribute(
    'aria-pressed',
    'true'
  )
  expect(screen.getByRole('tabpanel')).toHaveTextContent('model="gpt-5"')
})

test('without a model list the request still reads, with a name to fill in', () => {
  renderExample([])

  expect(screen.queryByRole('group')).toBeNull()
  expect(screen.getByRole('tabpanel')).toHaveTextContent('model="your-model"')
})
