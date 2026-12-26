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
import { expect, test } from 'vitest'

import {
  EXAMPLE_LANGUAGES,
  getExampleRequest,
  splitCode,
} from '../example-request'

test.each(EXAMPLE_LANGUAGES)(
  'the $label example calls the chosen model at the address of the site, without a key in it',
  ({ id }) => {
    const code = getExampleRequest(id, 'https://api.example.test', 'gpt-5')

    expect(code).toContain('https://api.example.test/v1')
    expect(code).toContain('"gpt-5"')
    expect(code).toContain('API_KEY')
    expect(code).not.toMatch(/sk-/)
  }
)

test('colouring a request keeps every character of it', () => {
  const code = getExampleRequest('curl', 'https://api.example.test', 'gpt-5')
  const parts = splitCode(code)

  expect(parts.map((part) => part.text).join('')).toBe(code)
  expect(parts[0]).toEqual({ text: 'curl', kind: 'keyword' })
  expect(parts).toContainEqual({ text: '"gpt-5"', kind: 'string' })
})
