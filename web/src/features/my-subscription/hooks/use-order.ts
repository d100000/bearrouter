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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'

import { MY_SUBSCRIPTION_KEY, subscriptionOrdersQueryOptions } from '../api'
import type { OrderType, SubscriptionOrder } from '../types'

const POLL_INTERVAL_MS = 4000
/** Orders created after this one, for example in another tab, come first. */
const RECENT_ORDERS = 20
/** Payment pages send people back without saying which order they paid. */
export const LATEST_ORDER = 'latest'
const NOT_BOUGHT: ReadonlySet<OrderType> = new Set(['grant', 'redeem'])

/** Follows one order until its payment has arrived or fallen through. */
export function useOrder(tradeNo: string) {
  const queryClient = useQueryClient()
  const findOrder = (orders?: SubscriptionOrder[] | null) =>
    orders?.find((order) =>
      tradeNo === LATEST_ORDER
        ? !NOT_BOUGHT.has(order.order_type)
        : order.trade_no === tradeNo
    )
  const query = useQuery({
    ...subscriptionOrdersQueryOptions(1, RECENT_ORDERS),
    staleTime: 0,
    refetchInterval: (state) => {
      const status = findOrder(state.state.data?.items)?.status
      return !status || status === 'pending' ? POLL_INTERVAL_MS : false
    },
    meta: { errorToast: false },
  })
  const order = findOrder(query.data?.items)
  const isOver = Boolean(order && order.status !== 'pending')

  // Whatever became of it, the plan or the balance may have changed.
  useEffect(() => {
    if (!isOver) return
    void queryClient.invalidateQueries({ queryKey: MY_SUBSCRIPTION_KEY })
    void queryClient.invalidateQueries({ queryKey: ['pricing'] })
  }, [isOver, queryClient])

  return { query, order }
}
