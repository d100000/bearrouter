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
import { useNavigate } from '@tanstack/react-router'
import { useCallback } from 'react'

import { useAuthStore } from '@/stores/auth-store'

import type { Plan, PlanPeriod } from '../types'

/** Path of the checkout for one plan and billing period. */
export function getPlanCheckoutPath(
  planId: number,
  period: PlanPeriod
): string {
  return `/subscription?plan=${planId}&period=${period}`
}

/**
 * Take the visitor to the checkout of a plan. Visitors who are not signed in
 * pass the sign-in page first and come back to it.
 */
export function useSelectPlan() {
  const navigate = useNavigate()
  const signedIn = useAuthStore((state) => Boolean(state.auth.user))

  return useCallback(
    (plan: Plan, period: PlanPeriod) => {
      const checkout = getPlanCheckoutPath(plan.id, period)
      if (signedIn) {
        void navigate({ href: checkout })
        return
      }
      void navigate({ to: '/sign-in', search: { redirect: checkout } })
    },
    [navigate, signedIn]
  )
}
