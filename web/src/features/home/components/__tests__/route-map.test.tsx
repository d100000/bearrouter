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
import { expect, test } from 'vitest'

import type { PricingModel } from '@/features/pricing/types'

import type { Vendor } from '../../lib/popular-models'
import { RouteMap } from '../route-map'

const vendors: Vendor[] = [
  {
    name: 'OpenAI',
    models: [{ model_name: 'gpt-5' } as PricingModel],
  },
  {
    name: 'Anthropic',
    models: [{ model_name: 'claude-opus-4-8' } as PricingModel],
  },
]

test('the map names what sends requests and the vendors that answer them, not their models', () => {
  render(<RouteMap vendors={vendors} ownSubscription={null} />)

  const [sources, targets] = screen.getAllByRole('list')
  expect(
    within(sources)
      .getAllByRole('listitem')
      .map((item) => item.textContent)
  ).toEqual(['Your app', 'Coding agent', 'Chatbot'])
  expect(within(targets).getAllByRole('listitem')).toHaveLength(2)
  expect(within(targets).getByText('Anthropic')).toBeInTheDocument()
  expect(within(targets).queryByText(/claude|gpt/)).not.toBeInTheDocument()
})

test('the map has a route from every source and to every vendor for the blocks to follow', () => {
  const { container } = render(
    <RouteMap vendors={vendors} ownSubscription={null} />
  )

  // The three sources twice: beside the bear, and above it on a phone.
  expect(container.querySelectorAll('path[data-route]')).toHaveLength(3 * 2 + 2)
})
