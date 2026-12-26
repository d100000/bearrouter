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
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { TableEmpty } from '../table-empty'

const bear = () => document.querySelector('img[src="/brand/bear-mark.svg"]')

function renderEmpty(icon?: React.ReactNode) {
  render(
    <table>
      <tbody>
        <TableEmpty colSpan={3} title='No keys' icon={icon} />
      </tbody>
    </table>
  )
}

it('shows the bear above the title of a table without rows', () => {
  renderEmpty()

  expect(screen.getByText('No keys')).toBeInTheDocument()
  expect(bear()).toHaveAttribute('alt', '')
})

it('shows the icon of the page instead of the bear', () => {
  renderEmpty(<span>own icon</span>)

  expect(screen.getByText('own icon')).toBeInTheDocument()
  expect(bear()).toBeNull()
})
