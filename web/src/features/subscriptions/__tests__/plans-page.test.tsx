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
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { Subscriptions } from '../index'
import { proPlan } from './plan-fixture'
import { mockApi, renderAdminPage } from './render-admin-page'

afterEach(() => vi.restoreAllMocks())

const answers = {
  '/api/user/topup/info': { payment_compliance_confirmed: true },
  '/api/subscription/admin/plans': [{ plan: proPlan, active_count: 12 }],
  '/api/subscription/admin/models': [
    { model: 'gpt-5', eligible: true, plan_ids: [2], active_users: 30 },
    { model: 'sora', eligible: false, plan_ids: [], active_users: 0 },
  ],
  '/api/option/waffo-pancake/subscription-product-options': { products: [] },
}

it('opens the editor of a linked plan and saves the change', async () => {
  const user = userEvent.setup()
  const { put } = mockApi(answers)
  renderAdminPage('/subscriptions', Subscriptions, '/subscriptions?plan=2')

  const dialog = await screen.findByRole('dialog')
  const title = within(dialog).getByRole('textbox', { name: 'Plan Title' })
  expect(title).toHaveValue('专业版')
  await user.click(within(dialog).getByRole('tab', { name: 'English' }))
  const english = within(dialog).getByRole('textbox', { name: 'Plan Title' })
  expect(english).toHaveValue('Pro')
  await user.clear(english)
  await user.type(english, 'Professional')
  await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

  await waitFor(() => expect(put).toHaveBeenCalledTimes(1))
  const [url, body] = put.mock.calls[0]
  expect(url).toBe('/api/subscription/admin/plans/2')
  expect(body).toMatchObject({
    plan: {
      title: '专业版',
      i18n: { en: { title: 'Professional' } },
      window_5h_quota: proPlan.window_5h_quota,
      upgrade_group: 'vip',
    },
  })
})

it('names the affected plans and users before a model leaves subscriptions', async () => {
  const user = userEvent.setup()
  const { put } = mockApi(answers)
  renderAdminPage('/subscriptions', Subscriptions, '/subscriptions?tab=models')

  await user.click(
    await screen.findByRole('switch', {
      name: 'Usable with a subscription: gpt-5',
    })
  )
  const confirm = await screen.findByRole('alertdialog')
  expect(await within(confirm).findByText('Pro')).toBeVisible()
  expect(within(confirm).getByText('30')).toBeVisible()
  expect(put).not.toHaveBeenCalled()

  await user.click(within(confirm).getByRole('button', { name: 'Turn off' }))
  await waitFor(() =>
    expect(put).toHaveBeenCalledWith('/api/subscription/admin/models', {
      model: 'gpt-5',
      eligible: false,
    })
  )
})
