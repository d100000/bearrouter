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

import type { Plan, PlanPeriod } from '../types'

/** Takes the visitor to the checkout, which also asks for the account. */
export function useSelectPlan() {
  const navigate = useNavigate()

  return useCallback(
    (plan: Plan, period: PlanPeriod) =>
      void navigate({ to: '/checkout', search: { plan: plan.id, period } }),
    [navigate]
  )
}
