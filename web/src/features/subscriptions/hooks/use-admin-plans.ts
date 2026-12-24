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
import { useQuery } from '@tanstack/react-query'

import { requireServerSuccess } from '@/lib/server-error-message'

import { getAdminPlans, getSubscriptionModels } from '../api'

export const ADMIN_PLANS_QUERY_KEY = ['admin-subscription-plans'] as const
export const SUBSCRIPTION_MODELS_QUERY_KEY = [
  'admin-subscription-models',
] as const

/** Every plan, lowest level first. Admin pages share this one query. */
export function useAdminPlans(enabled = true) {
  return useQuery({
    meta: { errorRedirect: false },
    queryKey: ADMIN_PLANS_QUERY_KEY,
    queryFn: async () => {
      const records = requireServerSuccess(await getAdminPlans()).data ?? []
      return [...records].sort(
        (a, b) =>
          a.plan.level_rank - b.plan.level_rank ||
          a.plan.sort_order - b.plan.sort_order ||
          a.plan.id - b.plan.id
      )
    },
    enabled,
  })
}

export function useSubscriptionModels(enabled = true) {
  return useQuery({
    meta: { errorRedirect: false },
    queryKey: SUBSCRIPTION_MODELS_QUERY_KEY,
    queryFn: getSubscriptionModels,
    enabled,
  })
}
