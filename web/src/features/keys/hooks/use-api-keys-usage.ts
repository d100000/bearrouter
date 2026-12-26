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
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'

import { requireServerSuccess } from '@/lib/server-error-message'

import { getApiKeysUsage } from '../api'
import type { ApiKey } from '../types'

const REFRESH_MS = 10_000

/** The keys with their current usage, refreshed while the page is in sight. */
export function useApiKeysUsage(apiKeys: ApiKey[]): ApiKey[] {
  const ids = apiKeys.map((apiKey) => apiKey.id)
  const { data } = useQuery({
    queryKey: ['api-keys-usage', ids],
    queryFn: async () => requireServerSuccess(await getApiKeysUsage(ids)),
    enabled: ids.length > 0,
    refetchInterval: REFRESH_MS,
    placeholderData: keepPreviousData,
    // The list works without it, and the next refresh tries again.
    meta: { errorToast: false, errorRedirect: false },
  })

  return useMemo(() => {
    const usage = new Map(
      (data?.data ?? []).map((item) => [item.token_id, item])
    )
    return apiKeys.map((apiKey) => ({
      ...apiKey,
      usage: usage.get(apiKey.id),
    }))
  }, [apiKeys, data])
}
