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
import type { UseFormReturn } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { DateTimePicker } from '@/components/datetime-picker'
import { sideDrawerSwitchItemClassName } from '@/components/drawer-layout'
import { MultiSelect } from '@/components/multi-select'
import { Button } from '@/components/ui/button'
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
import { Textarea } from '@/components/ui/textarea'
import { RelatedPolicyLink } from '@/features/system-settings/request-policies/related-policy-link'
import { getCurrencyDisplay, getCurrencyLabel } from '@/lib/currency'

import type { ApiKeyGroups } from '../hooks/use-api-key-groups'
import type { ApiKeyFormValues } from '../lib'
import { ApiKeyGroupCombobox } from './api-key-group-combobox'
import { AutoGroupOrderEditor } from './auto-group-order-editor'

type ApiKeyFormProps = { form: UseFormReturn<ApiKeyFormValues> }

/** Routing group of a key. Only shown to administrators. */
export function ApiKeyGroupFields(
  props: ApiKeyFormProps & { groups: ApiKeyGroups }
) {
  const { t } = useTranslation()
  const { form } = props
  const { groups, globalAutoGroupOptions, maxAutoGroups } = props.groups
  const selectedGroup = form.watch('group')
  const autoGroupsMode = form.watch('auto_groups_mode')

  return (
    <>
      <FormField
        control={form.control}
        name='group'
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('Group')}</FormLabel>
            <FormControl>
              <ApiKeyGroupCombobox
                options={groups}
                value={field.value}
                onValueChange={(group) => {
                  field.onChange(group)
                  if (group === 'auto') {
                    form.setValue('cross_group_retry', true, {
                      shouldDirty: true,
                    })
                    return
                  }
                  form.setValue('cross_group_retry', false, {
                    shouldDirty: true,
                  })
                }}
                placeholder={t('Select a group')}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {selectedGroup === 'auto' && (
        <FormField
          control={form.control}
          name='auto_groups'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Auto group order')}</FormLabel>
              <FormDescription>
                {t('Choose and order the groups this API key will try.')}
              </FormDescription>
              <FormControl>
                <AutoGroupOrderEditor
                  value={field.value}
                  mode={autoGroupsMode}
                  options={groups}
                  globalOptions={globalAutoGroupOptions}
                  maxCount={maxAutoGroups}
                  onChange={(value) => {
                    form.setValue('auto_groups_mode', value.mode, {
                      shouldDirty: true,
                      shouldValidate: false,
                    })
                    form.setValue(
                      'auto_groups',
                      value.groups.slice(0, maxAutoGroups),
                      {
                        shouldDirty: true,
                        shouldValidate: true,
                      }
                    )
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {selectedGroup === 'auto' && (
        <FormField
          control={form.control}
          name='cross_group_retry'
          render={({ field }) => (
            <FormItem className={sideDrawerSwitchItemClassName()}>
              <div className='flex flex-col gap-0.5'>
                <FormLabel className='text-sm'>
                  {t('Cross-group retry')}
                </FormLabel>
                <FormDescription className='line-clamp-2 text-xs sm:line-clamp-none'>
                  {t(
                    'When enabled, if channels in the current group fail, it will try channels in the next group in order.'
                  )}
                  <RelatedPolicyLink section='routing' />
                </FormDescription>
              </div>
              <FormControl>
                <Switch
                  checked={!!field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
      )}
    </>
  )
}

export function ApiKeyExpirationField(props: ApiKeyFormProps) {
  const { t } = useTranslation()
  const { form } = props

  const handleSetExpiry = (months: number, days: number, hours: number) => {
    if (months === 0 && days === 0 && hours === 0) {
      form.setValue('expired_time', null)
      return
    }

    const now = new Date()
    now.setMonth(now.getMonth() + months)
    now.setDate(now.getDate() + days)
    now.setHours(now.getHours() + hours)

    form.setValue('expired_time', now)
  }

  return (
    <FormField
      control={form.control}
      name='expired_time'
      render={({ field }) => (
        <FormItem>
          <FormLabel>{t('Expiration Time')}</FormLabel>
          <div className='grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center'>
            <FormControl>
              <DateTimePicker
                value={field.value ?? undefined}
                onChange={(date) => field.onChange(date ?? null)}
                placeholder={t('Never expires')}
                className='min-w-0 [&_input[type=time]]:w-24 sm:[&_input[type=time]]:w-32'
              />
            </FormControl>
            <div className='grid grid-cols-4 gap-2 sm:flex'>
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='px-2 text-xs sm:px-3 sm:text-sm'
                onClick={() => handleSetExpiry(0, 0, 0)}
              >
                {t('Never')}
              </Button>
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='px-2 text-xs sm:px-3 sm:text-sm'
                onClick={() => handleSetExpiry(1, 0, 0)}
              >
                {t('1 Month')}
              </Button>
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='px-2 text-xs sm:px-3 sm:text-sm'
                onClick={() => handleSetExpiry(0, 1, 0)}
              >
                {t('1 Day')}
              </Button>
              <Button
                type='button'
                variant='outline'
                size='sm'
                className='px-2 text-xs sm:px-3 sm:text-sm'
                onClick={() => handleSetExpiry(0, 0, 1)}
              >
                {t('1 Hour')}
              </Button>
            </div>
          </div>
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function ApiKeyQuotaFields(props: ApiKeyFormProps) {
  const { t } = useTranslation()
  const { form } = props
  const { meta: currencyMeta } = getCurrencyDisplay()
  const currencyLabel = getCurrencyLabel()
  const tokensOnly = currencyMeta.kind === 'tokens'
  const quotaLabel = t('Quota ({{currency}})', { currency: currencyLabel })
  const quotaPlaceholder = tokensOnly
    ? t('Enter quota in tokens')
    : t('Enter quota in {{currency}}', { currency: currencyLabel })
  const unlimitedQuota = form.watch('unlimited_quota')

  return (
    <>
      {!unlimitedQuota && (
        <FormField
          control={form.control}
          name='remain_quota_dollars'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{quotaLabel}</FormLabel>
              <FormControl>
                <Input
                  {...field}
                  type='number'
                  step={tokensOnly ? 1 : 0.01}
                  placeholder={quotaPlaceholder}
                  onChange={(e) =>
                    field.onChange(Number.parseFloat(e.target.value) || 0)
                  }
                />
              </FormControl>
              <FormDescription>
                {tokensOnly
                  ? t('Enter the quota amount in tokens')
                  : t('Enter the quota amount in {{currency}}', {
                      currency: currencyLabel,
                    })}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      <FormField
        control={form.control}
        name='unlimited_quota'
        render={({ field }) => (
          <FormItem className={sideDrawerSwitchItemClassName()}>
            <div className='flex flex-col gap-0.5'>
              <FormLabel className='text-sm'>{t('Unlimited Quota')}</FormLabel>
              <FormDescription className='text-xs'>
                {t('Enable unlimited quota for this API key')}
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  )
}

/** Which models, addresses and account data a key can reach. */
export function ApiKeyAccessFields(
  props: ApiKeyFormProps & { models: string[] }
) {
  const { t } = useTranslation()
  const { form, models } = props

  return (
    <>
      <FormField
        control={form.control}
        name='model_limits'
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('Model Limits')}</FormLabel>
            <FormControl>
              <MultiSelect
                options={models.map((m) => ({
                  label: m,
                  value: m,
                }))}
                selected={field.value}
                onChange={field.onChange}
                placeholder={t('Select models (empty for allow all)')}
              />
            </FormControl>
            <FormDescription>
              {t('Limit which models can be used with this key')}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='allow_ips'
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('IP Whitelist (supports CIDR)')}</FormLabel>
            <FormControl>
              <Textarea
                {...field}
                className='min-h-20 resize-none'
                placeholder={t('One IP per line (empty for no restriction)')}
                rows={3}
              />
            </FormControl>
            <FormDescription>
              {t(
                'Do not over-trust this feature. IP may be spoofed. Please use with nginx, CDN and other gateways.'
              )}
            </FormDescription>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name='allow_user_quota_query'
        render={({ field }) => (
          <FormItem className={sideDrawerSwitchItemClassName()}>
            <div className='flex flex-col gap-0.5'>
              <FormLabel className='text-sm'>
                {t('Allow querying user quota')}
              </FormLabel>
              <FormDescription className='text-xs'>
                {t(
                  "When enabled, this API key can be used to check your account's remaining and used quota."
                )}
              </FormDescription>
            </div>
            <FormControl>
              <Switch checked={field.value} onCheckedChange={field.onChange} />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  )
}
