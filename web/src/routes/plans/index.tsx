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
import { createFileRoute } from '@tanstack/react-router'
import { z } from 'zod'

import { PlansPage } from '@/features/plans/plans-page'

const plansSearchSchema = z.object({
  plan: z.number().int().positive().optional().catch(undefined),
  period: z.enum(['month', 'quarter', 'year']).optional().catch(undefined),
})

export const Route = createFileRoute('/plans/')({
  validateSearch: plansSearchSchema,
  component: PlansRoute,
})

function PlansRoute() {
  const navigate = Route.useNavigate()

  return (
    <PlansPage
      search={Route.useSearch()}
      onSearchChange={(search) =>
        void navigate({ search, replace: true, resetScroll: false })
      }
    />
  )
}
