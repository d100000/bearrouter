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
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import {
  mockApi,
  renderAdminPage,
} from '@/features/subscriptions/__tests__/render-admin-page'

import { VipAdmin } from '../index'

afterEach(() => vi.restoreAllMocks())

it('warns about a price below cost and saves the corrected discount', async () => {
  const user = userEvent.setup()
  const { put } = mockApi({
    '/api/vip/admin/config': {
      enabled: true,
      name: 'VIP',
      description: '',
      i18n: { en: { name: 'Member' } },
      period_prices: { month: { price: 9, enabled: true } },
      discounts: [{ model: 'gpt-5', ratio: 0.5 }],
      warnings: [{ model: 'gpt-5', ratio: 0.5, cost_ratio: 0.7 }],
    },
    '/api/subscription/admin/models': [],
  })
  renderAdminPage('/vip-admin', VipAdmin)

  expect(await screen.findByText(/Below cost/)).toHaveTextContent('70%')
  const ratio = screen.getByRole('spinbutton', { name: 'gpt-5: Price ratio' })
  await user.clear(ratio)
  expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  await user.type(ratio, '0.8')
  expect(screen.queryByText(/Below cost/)).toBeNull()

  await user.click(screen.getByRole('button', { name: 'Save changes' }))
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith('/api/vip/admin/config', {
      enabled: true,
      name: 'VIP',
      description: '',
      i18n: { en: { name: 'Member' } },
      period_prices: {
        month: { price: 9, enabled: true },
        quarter: { price: 0, enabled: false },
        year: { price: 0, enabled: false },
      },
      discounts: [{ model: 'gpt-5', ratio: 0.8 }],
    })
  )
})
