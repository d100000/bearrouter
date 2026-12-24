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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'

import { RedeemDialog } from '../components/dialogs/redeem-dialog'

const PURCHASE_URL = 'https://shop.example.com/codes'

function renderDialog(props: { topupLink?: string } = {}) {
  const onRedeemed = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RedeemDialog
        open
        onOpenChange={vi.fn()}
        topupLink={props.topupLink}
        onRedeemed={onRedeemed}
      />
    </QueryClientProvider>
  )
  return onRedeemed
}

afterEach(() => {
  vi.restoreAllMocks()
})

it('offers the purchase page when a purchase link is configured', () => {
  renderDialog({ topupLink: PURCHASE_URL })

  const purchase = screen.getByRole('link', { name: 'Buy redemption code' })
  expect(purchase).toHaveAttribute('href', PURCHASE_URL)
  expect(purchase).toHaveAttribute('target', '_blank')
  expect(purchase).toHaveAttribute('rel', 'noopener noreferrer')
})

it('shows only the code field when no purchase link is configured', () => {
  renderDialog()

  expect(screen.getByLabelText('Have a Code?')).toBeVisible()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

it('reports the opened plan when a code opens a subscription and adds no balance', async () => {
  vi.spyOn(api, 'post').mockResolvedValue({
    data: {
      success: true,
      data: 0,
      subscription: { plan_title: 'Pro', period: 'month', end_time: 1 },
    },
  })
  vi.spyOn(api, 'get').mockResolvedValue({ data: { success: true, data: {} } })
  const success = vi.spyOn(toast, 'success')
  const onRedeemed = renderDialog()

  await userEvent.type(screen.getByLabelText('Have a Code?'), 'CODE-1')
  await userEvent.click(screen.getByRole('button', { name: 'Redeem' }))

  await waitFor(() => expect(onRedeemed).toHaveBeenCalled())
  expect(success).toHaveBeenCalledWith('Your Pro subscription is active')
})
