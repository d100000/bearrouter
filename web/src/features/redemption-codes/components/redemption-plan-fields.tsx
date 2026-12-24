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
import { useEffect } from 'react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PLAN_PERIOD_LABEL_KEYS, PLAN_PERIODS } from '@/features/plans'
import { useAdminPlans } from '@/features/subscriptions/hooks/use-admin-plans'

import { useRedemptionValue } from '../hooks/use-redemption-value'
import type { RedemptionFormValues } from '../lib'

/** Plan and billing period of a subscription code. */
export function RedemptionPlanFields(props: {
  /** Reports the choice in words, for the code's name and the export. */
  onLabelChange: (label: string) => void
}) {
  const { t } = useTranslation()
  const { control, watch } = useFormContext<RedemptionFormValues>()
  const plans = useAdminPlans()
  const getValue = useRedemptionValue()
  const planId = watch('plan_id')
  const period = watch('period')
  const { onLabelChange } = props
  const label =
    planId > 0 ? getValue({ quota: 0, plan_id: planId, period }) : ''

  useEffect(() => onLabelChange(label), [label, onLabelChange])

  return (
    <div className='grid gap-4 sm:grid-cols-2'>
      <FormField
        control={control}
        name='plan_id'
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('Plan')}</FormLabel>
            <FormControl>
              <NativeSelect
                {...field}
                className='w-full'
                onChange={(event) => field.onChange(Number(event.target.value))}
              >
                <NativeSelectOption value={0} disabled>
                  {plans.isLoading ? t('Loading...') : t('Select a plan')}
                </NativeSelectOption>
                {plans.data?.map(({ plan }) => (
                  <NativeSelectOption key={plan.id} value={plan.id}>
                    {plan.title}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FormControl>
            {plans.isError ? (
              <FormDescription>{t('Could not load the data')}</FormDescription>
            ) : null}
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name='period'
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('Billing period')}</FormLabel>
            <FormControl>
              <NativeSelect {...field} className='w-full'>
                {PLAN_PERIODS.map((value) => (
                  <NativeSelectOption key={value} value={value}>
                    {t(PLAN_PERIOD_LABEL_KEYS[value])}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  )
}
