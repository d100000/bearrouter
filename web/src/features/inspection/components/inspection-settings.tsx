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
import { useForm, type Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Switch } from '@/components/ui/switch'
import { AdminSection, QueryContent } from '@/features/subscriptions/admin-ui'
import { INTERFACE_LANGUAGE_OPTIONS, toIntlLocale } from '@/i18n/languages'
import { handleServerError } from '@/lib/handle-server-error'

import { getInspectionConfig, updateInspectionConfig } from '../api'
import { getScopeLabels } from '../lib/labels'
import { INSPECTION_SCOPES, type InspectionConfigResponse } from '../types'

/** The languages the server writes reports in. */
const REPORT_LANGUAGES = INTERFACE_LANGUAGE_OPTIONS.filter((option) =>
  ['zhCN', 'en', 'zhTW'].includes(option.code)
)

const CONFIG_QUERY_KEY = ['inspection', 'config'] as const

const settingsSchema = z.object({
  enabled: z.boolean(),
  channel_id: z.coerce.number<number>().int().min(0),
  model: z.string(),
  run_at: z.string().regex(/^\d{2}:\d{2}$/),
  window_hours: z.coerce.number<number>().int().min(1).max(168),
  retention: z.coerce.number<number>().int().min(7).max(90),
  language: z.string().min(1),
  scopes: z.array(z.enum(INSPECTION_SCOPES)).min(1),
})
type SettingsValues = z.infer<typeof settingsSchema>

export function InspectionSettings() {
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: CONFIG_QUERY_KEY,
    queryFn: getInspectionConfig,
  })
  return (
    <QueryContent query={query}>
      {(config) => <SettingsForm config={config} />}
    </QueryContent>
  )
}

function SettingsForm(props: { config: InspectionConfigResponse }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { channels, ...saved } = props.config
  const values: SettingsValues = { ...saved, scopes: saved.scopes ?? [] }
  const form = useForm<SettingsValues>({
    resolver: zodResolver(
      settingsSchema
    ) as unknown as Resolver<SettingsValues>,
    values,
    resetOptions: { keepDirtyValues: true },
  })
  const scopes = getScopeLabels(t)
  const channelId = Number(form.watch('channel_id'))
  const model = form.watch('model')
  const models = channels?.find((item) => item.id === channelId)?.models ?? []

  const mutation = useMutation({
    mutationFn: (submitted: SettingsValues) =>
      updateInspectionConfig(submitted),
    onSuccess: (_result, submitted) => {
      toast.success(t('Settings saved'))
      form.reset(submitted)
      void queryClient.invalidateQueries({ queryKey: CONFIG_QUERY_KEY })
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })

  return (
    <Form {...form}>
      <form
        className='max-w-2xl space-y-12'
        onSubmit={form.handleSubmit((submitted) => mutation.mutate(submitted))}
      >
        <AdminSection
          title={t('Daily inspection')}
          description={t(
            'Reads summed-up figures only and never changes anything. Prompts and request contents are not sent or stored.'
          )}
        >
          <FormField
            control={form.control}
            name='enabled'
            render={({ field }) => (
              <FormItem className='flex items-center justify-between gap-4'>
                <FormLabel>{t('Run every day')}</FormLabel>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />
          <div className='grid gap-4 sm:grid-cols-3'>
            <FormField
              control={form.control}
              name='run_at'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Time')}</FormLabel>
                  <FormControl>
                    <Input {...field} type='time' />
                  </FormControl>
                  <FormDescription>{t('Site time zone')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='window_hours'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Hours to look back')}</FormLabel>
                  <FormControl>
                    <Input {...field} type='number' min={1} max={168} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='retention'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Reports to keep')}</FormLabel>
                  <FormControl>
                    <Input {...field} type='number' min={7} max={90} />
                  </FormControl>
                  <FormDescription>{t('7 to 90')}</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </AdminSection>

        <AdminSection
          title={t('Model that writes the report')}
          description={t(
            'Without a model, the report is written by fixed rules.'
          )}
        >
          <div className='grid gap-4 sm:grid-cols-3'>
            <FormField
              control={form.control}
              name='channel_id'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Channel')}</FormLabel>
                  <FormControl>
                    <NativeSelect
                      {...field}
                      className='w-full'
                      onChange={(event) => {
                        field.onChange(Number(event.target.value))
                        // A model belongs to its channel.
                        form.setValue('model', '', { shouldDirty: true })
                      }}
                    >
                      <NativeSelectOption value={0}>
                        {t('None')}
                      </NativeSelectOption>
                      {channels?.map((channel) => (
                        <NativeSelectOption key={channel.id} value={channel.id}>
                          {channel.name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='model'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Model')}</FormLabel>
                  <FormControl>
                    <NativeSelect
                      {...field}
                      className='w-full'
                      disabled={channelId === 0}
                    >
                      <NativeSelectOption value=''>
                        {t('None')}
                      </NativeSelectOption>
                      {model && !models.includes(model) ? (
                        <NativeSelectOption value={model}>
                          {model}
                        </NativeSelectOption>
                      ) : null}
                      {models.map((name) => (
                        <NativeSelectOption key={name} value={name}>
                          {name}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name='language'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Report language')}</FormLabel>
                  <FormControl>
                    <NativeSelect {...field} className='w-full'>
                      {REPORT_LANGUAGES.map((option) => (
                        <NativeSelectOption
                          key={option.code}
                          value={toIntlLocale(option.code)}
                        >
                          {option.label}
                        </NativeSelectOption>
                      ))}
                    </NativeSelect>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </AdminSection>

        <AdminSection title={t('What to inspect')}>
          <FormField
            control={form.control}
            name='scopes'
            render={({ field }) => (
              <FormItem>
                <ul className='space-y-4'>
                  {INSPECTION_SCOPES.map((scope) => (
                    <li key={scope} className='flex items-start gap-3'>
                      <Checkbox
                        id={`inspection-scope-${scope}`}
                        aria-describedby={`inspection-scope-${scope}-note`}
                        checked={field.value.includes(scope)}
                        onCheckedChange={(checked) =>
                          field.onChange(
                            INSPECTION_SCOPES.filter((item) =>
                              item === scope
                                ? checked
                                : field.value.includes(item)
                            )
                          )
                        }
                      />
                      <div className='min-w-0 space-y-0.5'>
                        <label
                          htmlFor={`inspection-scope-${scope}`}
                          className='text-sm'
                        >
                          {scopes[scope].label}
                        </label>
                        <p
                          id={`inspection-scope-${scope}-note`}
                          className='text-muted-foreground text-xs'
                        >
                          {scopes[scope].description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                {form.formState.errors.scopes ? (
                  <p role='alert' className='text-destructive text-sm'>
                    {t('Choose at least one area')}
                  </p>
                ) : null}
              </FormItem>
            )}
          />
        </AdminSection>

        <Button type='submit' disabled={mutation.isPending}>
          {mutation.isPending ? t('Saving...') : t('Save changes')}
        </Button>
      </form>
    </Form>
  )
}
