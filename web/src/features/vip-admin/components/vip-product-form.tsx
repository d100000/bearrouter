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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form'
import { Switch } from '@/components/ui/switch'
import {
  AdminSection,
  cleanLocalizedContent,
  LocalizedFields,
  ModelRowsEditor,
  parseModelRows,
  PeriodPriceFields,
  periodPricesSchema,
  QueryContent,
  readLocalizedContent,
  readPeriodPrices,
  toModelRowDrafts,
  useAdminFormat,
  type ModelRowField,
} from '@/features/subscriptions/admin-ui'
import { useSubscriptionModels } from '@/features/subscriptions/hooks/use-admin-plans'
import { handleServerError } from '@/lib/handle-server-error'

import { getVipConfig, updateVipConfig } from '../api'
import type { VipConfig, VipConfigResponse } from '../types'

const CONFIG_QUERY_KEY = ['vip-admin', 'config'] as const
const TEXT_FIELDS = ['name', 'description'] as const

export function VipProductForm() {
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: CONFIG_QUERY_KEY,
    queryFn: getVipConfig,
    // Edits must not be replaced by a refetch in the background.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return (
    <QueryContent query={query}>
      {(config) => (
        // A save returns new warnings; the form starts again from saved data.
        <ProductForm key={query.dataUpdatedAt} config={config} />
      )}
    </QueryContent>
  )
}

function ProductForm(props: { config: VipConfigResponse }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const queryClient = useQueryClient()
  const models = useSubscriptionModels()
  const { config } = props

  const text = z.object({ name: z.string(), description: z.string() })
  const schema = z.object({
    enabled: z.boolean(),
    name: z.string().trim().min(1, t('Please enter a name')),
    description: z.string(),
    i18n: z.object({ en: text, 'zh-TW': text }),
    period_prices: periodPricesSchema(t),
  })
  type ProductValues = z.infer<typeof schema>
  const form = useForm<ProductValues>({
    resolver: zodResolver(schema) as unknown as Resolver<ProductValues>,
    defaultValues: {
      enabled: config.enabled,
      name: config.name,
      description: config.description,
      i18n: readLocalizedContent(config.i18n, TEXT_FIELDS),
      period_prices: readPeriodPrices(config.period_prices),
    },
  })

  const [discounts, setDiscounts] = useState(() =>
    toModelRowDrafts(config.discounts ?? [], ['ratio'])
  )
  const fields: ModelRowField<'ratio'>[] = [
    {
      key: 'ratio',
      label: t('Price ratio'),
      min: 0.01,
      max: 1,
      step: 0.01,
    },
  ]
  const parsedDiscounts = parseModelRows(discounts, fields)
  const warnings = new Map(
    (config.warnings ?? []).map((item) => [item.model, item])
  )

  const mutation = useMutation({
    mutationFn: (next: VipConfig) => updateVipConfig(next),
    onSuccess: () => {
      toast.success(t('Settings saved'))
      void queryClient.invalidateQueries({ queryKey: CONFIG_QUERY_KEY })
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })

  return (
    <Form {...form}>
      <form
        className='max-w-3xl space-y-12'
        onSubmit={form.handleSubmit((values) => {
          if (!parsedDiscounts) return
          mutation.mutate({
            ...values,
            i18n: cleanLocalizedContent(values.i18n, config.i18n),
            discounts: parsedDiscounts,
          })
        })}
      >
        <AdminSection
          title={t('Product')}
          description={t(
            'VIP is sold apart from the plans and lowers the balance price of the models below. VIP orders pay no referral commission.'
          )}
        >
          <FormField
            control={form.control}
            name='enabled'
            render={({ field }) => (
              <FormItem className='flex items-center justify-between gap-4'>
                <FormLabel>{t('On sale')}</FormLabel>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <LocalizedFields
            fields={[
              { name: 'name', label: t('Name') },
              {
                name: 'description',
                label: t('Description'),
                placeholder: t('One selling point per line'),
                multiline: true,
              },
            ]}
          />
        </AdminSection>
        <AdminSection title={t('Price')}>
          <PeriodPriceFields />
        </AdminSection>
        <AdminSection
          title={t('Model discounts')}
          description={t(
            '0.8 charges 80% of the normal price. Models that are not listed keep the normal price.'
          )}
        >
          <ModelRowsEditor
            rows={discounts}
            onChange={setDiscounts}
            fields={fields}
            models={models.data?.map((item) => item.model) ?? []}
            initialValues={{ ratio: '0.9' }}
            emptyText={t('No model has a VIP discount yet.')}
            renderNote={(row) => {
              const warning = warnings.get(row.model)
              if (!warning || Number(row.values.ratio) >= warning.cost_ratio) {
                return null
              }
              return (
                <p role='status' className='text-warning text-xs'>
                  {t(
                    'Below cost: this model costs {{cost}} of its normal price upstream.',
                    { cost: format.share(warning.cost_ratio) }
                  )}
                </p>
              )
            }}
          />
        </AdminSection>
        <Button type='submit' disabled={mutation.isPending || !parsedDiscounts}>
          {mutation.isPending ? t('Saving...') : t('Save changes')}
        </Button>
      </form>
    </Form>
  )
}
