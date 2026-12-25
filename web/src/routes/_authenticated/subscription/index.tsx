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
import { createFileRoute, redirect, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'

import { MySubscriptionPage } from '@/features/my-subscription'

const subscriptionSearchSchema = z.object({
  plan: z.number().int().positive().optional().catch(undefined),
  period: z.enum(['month', 'quarter', 'year']).optional().catch(undefined),
  action: z
    .enum(['new', 'renew', 'upgrade', 'convert', 'vip'])
    .optional()
    .catch(undefined),
  tab: z.enum(['plan', 'orders']).optional().catch(undefined),
  /** Payment pages send people back with this, but not with the order. */
  pay: z
    .enum(['success', 'pending', 'fail', 'cancel'])
    .optional()
    .catch(undefined),
})

export const Route = createFileRoute('/_authenticated/subscription/')({
  component: RouteComponent,
  validateSearch: subscriptionSearchSchema,
  beforeLoad: ({ search }) => {
    const { action, period, plan } = search
    if (search.pay) {
      throw redirect({
        to: '/checkout',
        search: { order: 'latest' },
        replace: true,
      })
    }
    // Upgrades are paid here, next to the quota they are about.
    if (action !== 'upgrade' && (action || plan)) {
      throw redirect({
        to: '/checkout',
        search: { action, period, plan },
        replace: true,
      })
    }
  },
})

function RouteComponent() {
  const { tab, pay: _pay, ...search } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })

  return (
    <MySubscriptionPage
      search={search}
      onSearchHandled={() =>
        void navigate({
          search: { tab },
          hash: true,
          replace: true,
          resetScroll: false,
        })
      }
      tab={tab ?? 'plan'}
      onTabChange={(next) =>
        void navigate({ search: { tab: next }, replace: true })
      }
    />
  )
}
