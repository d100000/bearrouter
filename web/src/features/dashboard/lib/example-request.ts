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
/** A first request someone can paste into a terminal as it is. */
export function buildExampleRequest(options: {
  address: string
  apiKey: string
  model: string
}): string {
  const body = JSON.stringify(
    {
      model: options.model,
      messages: [{ role: 'user', content: 'Hello!' }],
    },
    null,
    2
  )
  return [
    `curl ${options.address}/chat/completions \\`,
    `  -H "Authorization: Bearer ${options.apiKey}" \\`,
    '  -H "Content-Type: application/json" \\',
    `  -d '${body}'`,
  ].join('\n')
}
