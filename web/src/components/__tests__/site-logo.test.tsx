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
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { DEFAULT_LOGO } from '@/lib/constants'

import { SiteLogo } from '../site-logo'

it('shows the default logo when the configured one does not load', () => {
  render(<SiteLogo src='/missing.svg' alt='Logo' />)
  fireEvent.error(screen.getByRole('img'))

  expect(screen.getByRole('img')).toHaveAttribute('src', DEFAULT_LOGO)
})

it('draws no broken image when the default logo fails too', () => {
  render(<SiteLogo src='/missing.svg' alt='Logo' />)
  fireEvent.error(screen.getByRole('img'))
  fireEvent.error(screen.getByRole('img'))

  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})

it('tries a newly configured logo after the earlier one failed', () => {
  const view = render(<SiteLogo src='/missing.svg' alt='Logo' />)
  fireEvent.error(screen.getByRole('img'))
  view.rerender(<SiteLogo src='/new.svg' alt='Logo' />)

  expect(screen.getByRole('img')).toHaveAttribute('src', '/new.svg')
})
