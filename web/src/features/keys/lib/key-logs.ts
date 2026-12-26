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
import type { ApiKey } from '../types'

const USAGE_DAYS = 30
const HOUR_MS = 60 * 60 * 1000

/**
 * The usage log of one key over the days its usage is shown for. The ID finds
 * the requests made before a rename; the name is what the page shows.
 */
export function getKeyLogsSearch(
  apiKey: Pick<ApiKey, 'id' | 'name'>,
  maxRangeDays = USAGE_DAYS
) {
  const now = new Date()
  const start = new Date(now)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - (Math.min(USAGE_DAYS, maxRangeDays) - 1))
  return {
    tokenId: apiKey.id,
    token: apiKey.name,
    startTime: start.getTime(),
    endTime: now.getTime() + HOUR_MS,
  }
}
