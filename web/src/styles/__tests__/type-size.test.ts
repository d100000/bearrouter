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
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { expect, test } from 'vitest'

const css = ['theme.css', 'index.css', 'brand.css', 'plan-card.css']
  .map((name) => readFileSync(path.resolve('src/styles', name), 'utf8'))
  .join('\n')

/** Every size is in rem, so a root size of its own changes all text at once. */
test('no window size changes the size of all text', () => {
  const rootRules = [
    ...css.matchAll(/(?:^|[\s,}])(?::root|html)[^{}]*\{[^}]*\}/g),
  ]
    .map((match) => match[0])
    .filter((rule) => /[\s;{]font-size:/.test(rule))

  expect(rootRules).toEqual([])
})
