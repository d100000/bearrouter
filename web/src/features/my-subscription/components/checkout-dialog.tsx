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
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import type { PlanPeriod } from '@/features/plans'

import { MY_SUBSCRIPTION_KEY } from '../api'
import { CHECKOUT_TITLE_KEYS } from '../lib/labels'
import type { CheckoutTarget, CreateOrderResult } from '../types'
import { CheckoutForm } from './checkout-form'
import { PaymentPending } from './payment-pending'

export type CheckoutDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  target: CheckoutTarget
  /** What is being bought: the plan title or the VIP name. */
  subject: string
  /** Periods the buyer can still switch between; one or none hides the choice. */
  periods?: readonly PlanPeriod[]
}

/** The only place money is spent on a plan or VIP: price, terms, payment. */
export function CheckoutDialog(props: CheckoutDialogProps) {
  const { t } = useTranslation()

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t(CHECKOUT_TITLE_KEYS[props.target.action])}
      contentClassName='sm:max-w-140'
    >
      <CheckoutSteps {...props} />
    </Dialog>
  )
}

/** Unmounted with the dialog, so every checkout starts from a fresh quote. */
function CheckoutSteps(props: CheckoutDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [pending, setPending] = useState<CreateOrderResult | null>(null)

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: MY_SUBSCRIPTION_KEY }),
      queryClient.invalidateQueries({ queryKey: ['pricing'] }),
    ])

  // The payment may have gone through since the last check.
  const refreshOnClose = useEffectEvent(() => {
    if (pending) void refresh()
  })
  useEffect(() => () => refreshOnClose(), [])

  const finish = () => {
    setPending(null)
    props.onOpenChange(false)
    toast.success(
      props.target.action === 'vip'
        ? t('VIP is active')
        : t('Your subscription is active')
    )
    void refresh()
  }

  if (pending) {
    return (
      <PaymentPending
        order={pending}
        onPaid={finish}
        onClosed={() => void refresh()}
        onBack={() => setPending(null)}
      />
    )
  }

  return (
    <CheckoutForm
      target={props.target}
      subject={props.subject}
      periods={props.periods}
      onCancel={() => props.onOpenChange(false)}
      onOrder={(result) => {
        if (result.status === 'success') finish()
        else setPending(result)
      }}
    />
  )
}
