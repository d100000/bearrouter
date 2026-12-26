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
import { expect, it } from 'vitest'

import { buildApiParams } from '../lib/utils'

const page = { page: 1, pageSize: 20, isAdmin: false }

it('asks for one API key by its number, since names can repeat', () => {
  const params = buildApiParams({
    ...page,
    searchParams: { tokenId: 7, token: 'my-app' },
  })
  expect(params.token_id).toBe(7)
  expect(params).not.toHaveProperty('token_name')
})

it('still searches by a typed name', () => {
  const params = buildApiParams({ ...page, searchParams: { token: 'my-app' } })
  expect(params.token_name).toBe('my-app')
  expect(params).not.toHaveProperty('token_id')
})
