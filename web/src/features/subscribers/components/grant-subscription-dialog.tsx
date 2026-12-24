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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  PLAN_PERIOD_LABEL_KEYS,
  PLAN_PERIODS,
  type PlanPeriod,
} from '@/features/plans'
import { UserPicker, type PickedUser } from '@/features/subscriptions/admin-ui'
import { useAdminPlans } from '@/features/subscriptions/hooks/use-admin-plans'

import { useSubscriberAction } from '../hooks/use-subscriber-action'

/** Give a user a plan for one billing period, free of charge. */
export function GrantSubscriptionDialog(props: {
  onClose: () => void
  /** Left out, the administrator picks the user first. */
  user?: PickedUser
}) {
  const { t } = useTranslation()
  const plansQuery = useAdminPlans()
  const mutation = useSubscriberAction(props.onClose)
  const [picked, setPicked] = useState<PickedUser | null>(null)
  const [planId, setPlanId] = useState('')
  const [period, setPeriod] = useState<PlanPeriod>('month')
  const user = props.user ?? picked

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={
        props.user
          ? t('Grant a subscription to {{username}}', {
              username: props.user.username,
            })
          : t('Grant a subscription')
      }
      desc={t(
        'Starts the plan now, or adds the time to the end when the user already has this plan. The user pays nothing.'
      )}
      confirmText={t('Grant subscription')}
      disabled={!user || !planId}
      isLoading={mutation.isPending}
      handleConfirm={() => {
        if (!user || !planId) return
        mutation.mutate({
          userId: user.id,
          body: { action: 'grant', plan_id: Number(planId), period },
        })
      }}
    >
      <div className='space-y-4'>
        {props.user ? null : (
          <UserPicker id='grant-user' value={picked} onChange={setPicked} />
        )}
        <div className='space-y-1.5'>
          <Label htmlFor='grant-plan'>{t('Plan')}</Label>
          <NativeSelect
            id='grant-plan'
            className='w-full'
            value={planId}
            onChange={(event) => setPlanId(event.target.value)}
          >
            <NativeSelectOption value='' disabled>
              {plansQuery.isLoading ? t('Loading...') : t('Select a plan')}
            </NativeSelectOption>
            {plansQuery.data?.map(({ plan }) => (
              <NativeSelectOption key={plan.id} value={plan.id}>
                {plan.title}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
        <div className='space-y-1.5'>
          <Label htmlFor='grant-period'>{t('Billing period')}</Label>
          <NativeSelect
            id='grant-period'
            className='w-full'
            value={period}
            onChange={(event) => setPeriod(event.target.value as PlanPeriod)}
          >
            {PLAN_PERIODS.map((value) => (
              <NativeSelectOption key={value} value={value}>
                {t(PLAN_PERIOD_LABEL_KEYS[value])}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      </div>
    </ConfirmDialog>
  )
}
