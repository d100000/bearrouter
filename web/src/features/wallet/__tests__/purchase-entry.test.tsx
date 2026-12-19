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
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { RechargeFormCard } from '../components/recharge-form-card'

const PURCHASE_URL = 'https://shop.example.com/codes'

function renderCard(props: { topupLink?: string; redemption?: boolean }) {
  render(
    <RechargeFormCard
      topupInfo={{
        enable_online_topup: false,
        enable_stripe_topup: false,
        enable_redemption: props.redemption ?? true,
        pay_methods: [],
        min_topup: 1,
        stripe_min_topup: 1,
        amount_options: [],
        discount: {},
      }}
      topupLink={props.topupLink}
      presetAmounts={[]}
      selectedPreset={null}
      topupAmount={1}
      paymentAmount={1}
      calculating={false}
      paymentLoading={null}
      redemptionCode=''
      redeeming={false}
      onSelectPreset={vi.fn()}
      onTopupAmountChange={vi.fn()}
      onPaymentMethodSelect={vi.fn()}
      onRedemptionCodeChange={vi.fn()}
      onRedeem={vi.fn()}
    />
  )
}

it('offers the purchase page before the code field when a purchase link is configured', async () => {
  const user = userEvent.setup()
  renderCard({ topupLink: PURCHASE_URL })

  const purchase = screen.getByRole('link', { name: 'Buy redemption code' })
  expect(purchase).toBeVisible()
  expect(purchase).toHaveAttribute('href', PURCHASE_URL)
  expect(purchase).toHaveAttribute('target', '_blank')
  expect(purchase).toHaveAttribute('rel', 'noopener noreferrer')

  await user.tab()
  expect(purchase).toHaveFocus()
  await user.tab()
  expect(screen.getByLabelText('Have a Code?')).toHaveFocus()
})

it('keeps the code field without a purchase entry when no purchase link is configured', () => {
  renderCard({ topupLink: '' })

  expect(screen.getByLabelText('Have a Code?')).toBeVisible()
  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})

it('hides the purchase entry when redemption codes are disabled', () => {
  renderCard({ topupLink: PURCHASE_URL, redemption: false })

  expect(screen.queryByRole('link')).not.toBeInTheDocument()
})
