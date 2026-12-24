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

import { api } from '@/lib/api'
import { requireServerSuccess } from '@/lib/server-error-message'

import type { PublicPlan } from './types'

type PublicPlansResponse = {
  success: boolean
  message?: string
  data?: PublicPlan[] | null
}

/** Plans on sale, lowest level first. Needs no sign-in. */
export async function getPublicPlans(): Promise<PublicPlan[]> {
  const res = await api.get<PublicPlansResponse>('/api/subscription/plans')
  return requireServerSuccess(res.data).data ?? []
}

export const publicPlansQueryOptions = queryOptions({
  queryKey: ['plans', 'public'] as const,
  queryFn: getPublicPlans,
  staleTime: 60 * 1000,
})
