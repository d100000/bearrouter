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
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  SideDrawerSection,
  sideDrawerSwitchItemClassName,
} from '@/components/drawer-layout'
import { MultiSelect } from '@/components/multi-select'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { PLAN_PERIODS, PlanQuotaDeal } from '@/features/plans'
import { getCurrencyLabel } from '@/lib/currency'
import { getEditableQuotaStep, parseQuotaFromDollars } from '@/lib/format'

import { LocalizedFields, PeriodPriceFields } from '../admin-ui'
import { useSubscriptionModels } from '../hooks/use-admin-plans'
import type { PlanFormValues } from '../lib'

type NumberFieldName =
  | 'level_rank'
  | 'commission_ratio'
  | 'window_5h_amount'
  | 'window_week_amount'
  | 'window_month_amount'
  | 'max_concurrency'
  | 'rpm'

function NumberField(props: {
  name: NumberFieldName
  label: string
  description?: string
  step?: number
  max?: number
}) {
  const { control } = useFormContext<PlanFormValues>()
  return (
    <FormField
      control={control}
      name={props.name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{props.label}</FormLabel>
          <FormControl>
            <Input
              {...field}
              type='number'
              min={0}
              max={props.max}
              step={props.step ?? 1}
            />
          </FormControl>
          {props.description ? (
            <FormDescription>{props.description}</FormDescription>
          ) : null}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

function SwitchField(props: {
  name: 'enabled' | 'recommended' | 'all_models'
  label: string
  description?: string
}) {
  const { control } = useFormContext<PlanFormValues>()
  return (
    <FormField
      control={control}
      name={props.name}
      render={({ field }) => (
        <FormItem className={sideDrawerSwitchItemClassName()}>
          <div className='min-w-0 space-y-0.5'>
            <FormLabel>{props.label}</FormLabel>
            {props.description ? (
              <FormDescription>{props.description}</FormDescription>
            ) : null}
            <FormMessage />
          </div>
          <FormControl>
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </FormControl>
        </FormItem>
      )}
    />
  )
}

/** The discount visitors will read, from the prices and quota as typed. */
function QuotaDeals() {
  const { watch } = useFormContext<PlanFormValues>()
  const [prices, amount] = watch(['period_prices', 'window_month_amount'])
  const plan = {
    period_prices: prices,
    window_month_quota: parseQuotaFromDollars(Number(amount) || 0),
  }
  return PLAN_PERIODS.map((period) => (
    <PlanQuotaDeal key={period} plan={plan} period={period} />
  ))
}

/** Name, position and price: what a visitor sees when choosing a plan. */
export function PlanOfferFields() {
  const { t } = useTranslation()
  return (
    <>
      <SideDrawerSection>
        <h3 className='text-base font-normal'>{t('Name and description')}</h3>
        <LocalizedFields
          fields={[
            {
              name: 'title',
              label: t('Plan Title'),
              placeholder: t('e.g. Basic Plan'),
            },
            {
              name: 'subtitle',
              label: t('Plan Subtitle'),
              placeholder: t('e.g. Suitable for light usage'),
            },
            {
              name: 'description',
              label: t('Description'),
              placeholder: t('One selling point per line'),
              multiline: true,
            },
          ]}
        />
        <NumberField
          name='level_rank'
          label={t('Level')}
          description={t(
            'Users can only upgrade to a plan with a higher level.'
          )}
        />
        <SwitchField name='recommended' label={t('Mark as recommended')} />
        <SwitchField name='enabled' label={t('On sale')} />
      </SideDrawerSection>
      <SideDrawerSection>
        <h3 className='text-base font-normal'>{t('Price')}</h3>
        <PeriodPriceFields />
        <QuotaDeals />
        <NumberField
          name='commission_ratio'
          label={t('Referral commission (%)')}
          description={t(
            'Share of each payment for this plan that goes to the inviter. 0 pays no commission.'
          )}
          max={100}
          step={0.1}
        />
      </SideDrawerSection>
    </>
  )
}

/** Quota windows, rate limits and models: what a subscriber may use. */
export function PlanLimitFields() {
  const { t } = useTranslation()
  const { control, watch } = useFormContext<PlanFormValues>()
  const allModels = watch('all_models')
  const modelsQuery = useSubscriptionModels(!allModels)
  const currency = getCurrencyLabel()
  const step = getEditableQuotaStep()
  const eligible = (modelsQuery.data ?? [])
    .filter((model) => model.eligible)
    .map((model) => model.model)

  return (
    <>
      <SideDrawerSection>
        <h3 className='text-base font-normal'>{t('Quota and limits')}</h3>
        <p className='text-muted-foreground text-xs'>
          {t('0 means unlimited.')}
        </p>
        <div className='grid gap-4 sm:grid-cols-3'>
          <NumberField
            name='window_5h_amount'
            label={`${t('5-hour quota')} (${currency})`}
            step={step}
          />
          <NumberField
            name='window_week_amount'
            label={`${t('Weekly quota')} (${currency})`}
            step={step}
          />
          <NumberField
            name='window_month_amount'
            label={`${t('Monthly quota')} (${currency})`}
            step={step}
          />
        </div>
        <div className='grid gap-4 sm:grid-cols-2'>
          <NumberField
            name='max_concurrency'
            label={t('Concurrent requests')}
          />
          <NumberField name='rpm' label={t('Requests per minute')} />
        </div>
      </SideDrawerSection>
      <SideDrawerSection>
        <h3 className='text-base font-normal'>{t('Usable models')}</h3>
        <SwitchField
          name='all_models'
          label={t('All models usable with a subscription')}
          description={t(
            'Includes models that are added later. Turn it off to choose models one by one.'
          )}
        />
        {allModels ? null : (
          <FormField
            control={control}
            name='models'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Models')}</FormLabel>
                <FormControl>
                  <MultiSelect
                    options={[
                      ...eligible.map((model) => ({
                        value: model,
                        label: model,
                      })),
                      // A chosen model that was switched off later stays
                      // visible, so it can be removed.
                      ...(modelsQuery.data ? field.value : [])
                        .filter((model) => !eligible.includes(model))
                        .map((model) => ({
                          value: model,
                          label: model,
                          hint: t('Balance only'),
                        })),
                    ]}
                    selected={field.value}
                    onChange={field.onChange}
                    maxVisibleChips={12}
                    placeholder={t('Search models...')}
                  />
                </FormControl>
                <FormDescription>
                  {modelsQuery.isError
                    ? t('Could not load the data')
                    : t(
                        'Only models switched on in the "Models for subscriptions" tab are offered.'
                      )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        )}
      </SideDrawerSection>
    </>
  )
}
