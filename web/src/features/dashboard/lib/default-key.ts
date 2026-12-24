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
import { queryOptions } from '@tanstack/react-query'

import { getApiKeys } from '@/features/keys/api'
import type { ApiKey } from '@/features/keys/types'
import { requireServerSuccess } from '@/lib/server-error-message'

const ENABLED_STATUS = 1

export const DEFAULT_KEY_QUERY_KEY = ['overview', 'default-key'] as const

/** The oldest usable key, which is the one made at registration. */
async function getDefaultKey(): Promise<ApiKey | null> {
  const result = requireServerSuccess(await getApiKeys({ p: 1, size: 100 }))
  return (result.data?.items ?? [])
    .filter((item) => item.status === ENABLED_STATUS)
    .reduce<ApiKey | null>(
      (oldest, item) => (oldest && oldest.id < item.id ? oldest : item),
      null
    )
}

export const defaultKeyQueryOptions = queryOptions({
  queryKey: DEFAULT_KEY_QUERY_KEY,
  queryFn: getDefaultKey,
})
