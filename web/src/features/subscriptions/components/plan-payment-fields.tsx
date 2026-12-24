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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { SideDrawerSection } from '@/components/drawer-layout'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Combobox } from '@/components/ui/combobox'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { getPaymentErrorTranslation } from '@/features/wallet/lib/payment'
import { handleServerError } from '@/lib/handle-server-error'

import {
  createWaffoPancakeSubscriptionProduct,
  listWaffoPancakeSubscriptionProductOptions,
} from '../api'
import type { PlanFormValues } from '../lib'

const PANCAKE_PRODUCTS_QUERY_KEY = ['waffo-pancake-subscription-products']

/** Product IDs of the payment providers that sell a product they know. */
export function PlanPaymentFields() {
  const { t } = useTranslation()
  const { control } = useFormContext<PlanFormValues>()

  return (
    <Collapsible>
      <CollapsibleTrigger
        render={
          <Button
            type='button'
            variant='ghost'
            className='group w-full justify-between'
          />
        }
      >
        {t('Advanced')}
        <ChevronDown
          aria-hidden='true'
          className='transition-transform group-data-panel-open:rotate-180'
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <SideDrawerSection>
          <h3 className='text-base font-normal'>{t('Payment product IDs')}</h3>
          <p className='text-muted-foreground text-xs'>
            {t(
              'Stripe/Creem requires creating products on the third-party platform and entering the ID'
            )}
          </p>
          <FormField
            control={control}
            name='stripe_price_id'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Stripe Price ID</FormLabel>
                <FormControl>
                  <Input {...field} placeholder='price_...' />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={control}
            name='creem_product_id'
            render={({ field }) => (
              <FormItem>
                <FormLabel>Creem Product ID</FormLabel>
                <FormControl>
                  <Input {...field} placeholder='prod_...' />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <PancakeProductField />
        </SideDrawerSection>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** Pick a Waffo Pancake product of the saved store, or create one from the form. */
function PancakeProductField() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { control, setValue, watch } = useFormContext<PlanFormValues>()
  const title = watch('title').trim()
  const monthly = watch('period_prices.month')
  const amount = Number(monthly.price)

  // Best effort: without a configured store the list stays empty.
  const products = useQuery({
    meta: { errorRedirect: false, errorToast: false },
    queryKey: PANCAKE_PRODUCTS_QUERY_KEY,
    queryFn: async () => {
      const res = await listWaffoPancakeSubscriptionProductOptions()
      return res.message === 'success' ? (res.data?.products ?? []) : []
    },
  })

  const create = useMutation({
    mutationFn: () =>
      createWaffoPancakeSubscriptionProduct({
        name: title,
        amount: amount.toFixed(2),
      }),
    onSuccess: (res) => {
      if (res.message !== 'success' || !res.data?.product_id) {
        const reason = getPaymentErrorTranslation(res)
        const failure = t('Waffo Pancake product creation failed')
        handleServerError(res.data, undefined, {
          title: reason ? `${failure}: ${reason}` : failure,
        })
        return
      }
      setValue('waffo_pancake_product_id', res.data.product_id, {
        shouldDirty: true,
      })
      toast.success(
        `${t('Waffo Pancake product created')}: ${res.data.product_id}`
      )
      void queryClient.invalidateQueries({
        queryKey: PANCAKE_PRODUCTS_QUERY_KEY,
      })
    },
    onError: (error) =>
      handleServerError(error, t('Waffo Pancake product creation failed')),
  })

  return (
    <FormField
      control={control}
      name='waffo_pancake_product_id'
      render={({ field }) => {
        const items = (products.data ?? []).map((product) => ({
          value: product.id,
          label: `${product.name} (${product.id})`,
        }))
        if (field.value && !items.some((item) => item.value === field.value)) {
          items.push({ value: field.value, label: field.value })
        }
        return (
          <FormItem>
            <FormLabel>Waffo Pancake Product ID</FormLabel>
            <div className='flex gap-2'>
              <Combobox
                options={items}
                value={field.value}
                onValueChange={field.onChange}
                disabled={items.length === 0}
                className='w-full flex-1'
                placeholder={t('Select a product')}
              />
              <Button
                type='button'
                variant='outline'
                className='shrink-0'
                disabled={create.isPending || !title || !(amount > 0)}
                onClick={() => create.mutate()}
              >
                {create.isPending ? t('Creating...') : t('Create')}
              </Button>
            </div>
            <FormDescription>
              {t(
                'Creates a Pancake product in the saved store using this plan’s title and monthly price. Requires Waffo Pancake to be fully configured in Payment settings first.'
              )}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )
      }}
    />
  )
}
