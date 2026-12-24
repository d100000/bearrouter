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
import { afterEach, expect, test } from 'vitest'

import { scaleToRootFont } from '../type-scale'

afterEach(() => {
  document.documentElement.style.fontSize = ''
})

test.each([
  { root: '16px', want: 150 },
  { root: '18px', want: 169 },
  { root: '20px', want: 188 },
  { root: '', want: 150 },
])('a 150px column is $want px wide at a root size of "$root"', (scale) => {
  document.documentElement.style.fontSize = scale.root
  expect(scaleToRootFont(150)).toBe(scale.want)
})
