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
import { submitPaymentForm } from '@/features/wallet/lib'

import type { CreateOrderResult } from '../types'

/** Sends the buyer to the payment page of a pending order, in a new tab. */
export function openPayment(order: CreateOrderResult): void {
  if (order.status !== 'pending') return
  if (order.form) {
    submitPaymentForm(order.form.url, order.form.params)
    return
  }
  if (!order.redirect_url) return
  // Browsers may block a tab opened after a request; use this tab then.
  const opened = window.open(order.redirect_url, '_blank')
  if (!opened) window.location.assign(order.redirect_url)
}
