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
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation } from '@tanstack/react-query'
import { useForm, type Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  sideDrawerContentClassName,
  sideDrawerFooterClassName,
  sideDrawerFormClassName,
  sideDrawerHeaderClassName,
} from '@/components/drawer-layout'
import { Button } from '@/components/ui/button'
import { Form } from '@/components/ui/form'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { handleServerError } from '@/lib/handle-server-error'
import { requireServerSuccess } from '@/lib/server-error-message'

import { createPlan, updatePlan } from '../api'
import {
  formValuesToPlanPayload,
  getPlanFormSchema,
  planToFormValues,
  type PlanFormValues,
} from '../lib'
import type { AdminPlan, AdminPlanRecord } from '../types'
import { PlanLimitFields, PlanOfferFields } from './plan-fields'
import { PlanPaymentFields } from './plan-payment-fields'
import { useSubscriptions } from './subscriptions-provider'

type SubscriptionsMutateDrawerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  currentRow?: AdminPlanRecord
}

export function SubscriptionsMutateDrawer(
  props: SubscriptionsMutateDrawerProps
) {
  const { t } = useTranslation()
  const plan = props.currentRow?.plan

  return (
    <Sheet open={props.open} onOpenChange={props.onOpenChange}>
      <SheetContent className={sideDrawerContentClassName('sm:max-w-170')}>
        <SheetHeader className={sideDrawerHeaderClassName()}>
          <SheetTitle>
            {plan ? t('Update plan info') : t('Create new subscription plan')}
          </SheetTitle>
          <SheetDescription>
            {t(
              'Changes apply to new purchases. Running subscriptions keep what they were sold with.'
            )}
          </SheetDescription>
        </SheetHeader>
        <PlanForm
          key={plan?.id ?? 'new'}
          plan={plan}
          onSaved={() => props.onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  )
}

function PlanForm(props: { plan?: AdminPlan; onSaved: () => void }) {
  const { t } = useTranslation()
  const { triggerRefresh } = useSubscriptions()
  const form = useForm<PlanFormValues>({
    resolver: zodResolver(
      getPlanFormSchema(t)
    ) as unknown as Resolver<PlanFormValues>,
    defaultValues: planToFormValues(props.plan),
  })
  const mutation = useMutation({
    mutationFn: async (values: PlanFormValues) => {
      const payload = formValuesToPlanPayload(values, props.plan)
      requireServerSuccess(
        props.plan
          ? await updatePlan(props.plan.id, payload)
          : await createPlan(payload)
      )
    },
    onSuccess: () => {
      toast.success(props.plan ? t('Update succeeded') : t('Create succeeded'))
      triggerRefresh()
      props.onSaved()
    },
    onError: (error) => handleServerError(error, t('Request failed')),
  })

  return (
    <>
      <Form {...form}>
        <form
          id='subscription-form'
          className={sideDrawerFormClassName()}
          onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
        >
          <PlanOfferFields />
          <PlanLimitFields />
          <PlanPaymentFields />
        </form>
      </Form>
      <SheetFooter className={sideDrawerFooterClassName()}>
        <SheetClose render={<Button variant='outline' />}>
          {t('Close')}
        </SheetClose>
        <Button
          form='subscription-form'
          type='submit'
          disabled={mutation.isPending}
        >
          {mutation.isPending ? t('Saving...') : t('Save changes')}
        </Button>
      </SheetFooter>
    </>
  )
}
