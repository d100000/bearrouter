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
import { createServerError } from '@/lib/server-error-message'

import { createApiKey, fetchTokenKey, getApiKeys } from '../api'
import type { ApiKeyFormData } from '../types'

export type CreatedApiKey = {
  name: string
  /** The full key. Undefined when it exists but could not be read back. */
  secret?: string
}

/** The full key of a token, with the prefix clients expect. */
export async function fetchFullKey(id: number): Promise<string> {
  const result = await fetchTokenKey(id)
  if (!result.success || !result.data?.key) throw createServerError(result)
  return `sk-${result.data.key}`
}

/**
 * Creates one key and reads it back in full. The create endpoint does not say
 * which key it made, so it is the newest one with that name.
 */
export async function createKeyAndReveal(
  data: ApiKeyFormData
): Promise<CreatedApiKey> {
  const created = await createApiKey(data)
  if (!created.success) throw createServerError(created)

  try {
    let id = created.data?.id
    if (!id) {
      const list = await getApiKeys({ p: 1, size: 20 })
      id = (list.data?.items ?? [])
        .filter((item) => item.name === data.name)
        .reduce((newest, item) => Math.max(newest, item.id), 0)
    }
    if (!id) return { name: data.name }
    return { name: data.name, secret: await fetchFullKey(id) }
  } catch {
    // The key exists: failing here would make people create a second one.
    return { name: data.name }
  }
}
