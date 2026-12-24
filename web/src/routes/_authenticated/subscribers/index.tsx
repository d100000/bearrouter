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
import { createFileRoute, redirect } from '@tanstack/react-router'
import { z } from 'zod'

import { Subscribers } from '@/features/subscribers'
import {
  SUBSCRIBER_SORTS,
  SUBSCRIBER_STATUSES,
  SUBSCRIBER_TAGS,
} from '@/features/subscribers/types'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

/** Links may name one value instead of a list, as in `?status=expiring`. */
function oneOrMore<T extends z.ZodType>(item: T) {
  return z.union([z.array(item), item.transform((value) => [value])])
}

const searchSchema = z.object({
  page: z.number().optional().catch(undefined),
  pageSize: z.number().optional().catch(undefined),
  filter: z.coerce.string().optional().catch(undefined),
  plan: z.array(z.string()).optional().catch(undefined),
  status: oneOrMore(z.enum(SUBSCRIBER_STATUSES)).optional().catch(undefined),
  tag: oneOrMore(z.enum(SUBSCRIBER_TAGS)).optional().catch(undefined),
  /** Only users who cost more than they paid. */
  loss: z.boolean().optional().catch(undefined),
  sort: z.enum(SUBSCRIBER_SORTS).optional().catch(undefined),
  order: z.enum(['asc', 'desc']).optional().catch(undefined),
})

export const Route = createFileRoute('/_authenticated/subscribers/')({
  beforeLoad: () => {
    const { auth } = useAuthStore.getState()
    if (!auth.user || auth.user.role < ROLE.ADMIN) {
      throw redirect({ to: '/403' })
    }
  },
  validateSearch: searchSchema,
  component: Subscribers,
})
