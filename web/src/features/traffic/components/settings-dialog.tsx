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
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId } from 'react'
import { useForm, useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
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
import { handleServerError } from '@/lib/handle-server-error'

import { saveTraffic, type TrafficSnapshot } from '../api'
import {
  trafficConfigSchema,
  utcOffset,
  type TrafficConfig,
} from '../lib/config'

const offsets = Array.from(
  { length: (840 + 720) / 15 + 1 },
  (_, i) => i * 15 - 720
)

function TrafficNumberField(props: {
  name: 'limit_gb' | 'warning_percent' | 'reset_day'
  label: string
  description?: string
  min: number
  max: number
  step?: number
}) {
  const { control } = useFormContext<TrafficConfig>()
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
              min={props.min}
              max={props.max}
              step={props.step ?? 1}
              value={Number.isFinite(field.value) ? field.value : ''}
              onChange={(event) =>
                field.onChange(event.currentTarget.valueAsNumber)
              }
            />
          </FormControl>
          {props.description && (
            <FormDescription>{props.description}</FormDescription>
          )}
          <FormMessage />
        </FormItem>
      )}
    />
  )
}

export function TrafficSettingsDialog(props: {
  node: string
  config: TrafficConfig
  onClose: () => void
}) {
  const { t } = useTranslation()
  const formId = useId()
  const client = useQueryClient()
  const form = useForm<TrafficConfig>({
    resolver: zodResolver(trafficConfigSchema(t)),
    defaultValues: props.config,
  })
  const save = useMutation({
    mutationFn: saveTraffic,
    onSuccess: async (snapshot) => {
      // A default-node request and an explicit selection can reference the same node.
      const matching = {
        queryKey: ['server-traffic'],
        predicate: (query: { state: { data: unknown } }) =>
          (query.state.data as TrafficSnapshot | undefined)?.node ===
          snapshot.node,
      }
      await client.cancelQueries(matching)
      client.setQueriesData(matching, snapshot)
      toast.success(t('Settings updated successfully'))
      props.onClose()
    },
    onError: (error) =>
      handleServerError(error, t('Save failed, please retry')),
  })

  return (
    <Dialog
      open
      title={t('Traffic settings')}
      descriptionClassName='text-xs sm:text-sm'
      description={
        <>
          <span className='block break-all'>{props.node}</span>
          {t(
            'Traffic counts the interfaces that hold the default route, so container and tunnel traffic is not counted twice. Without a default route, all active non-loopback interfaces count. Inside a container, only the container’s own traffic is visible.'
          )}
        </>
      }
      onOpenChange={(open) => {
        if (!open && !save.isPending) props.onClose()
      }}
      footer={
        <>
          <Button
            variant='outline'
            disabled={save.isPending}
            onClick={props.onClose}
          >
            {t('Cancel')}
          </Button>
          <Button form={formId} type='submit' disabled={save.isPending}>
            {save.isPending ? t('Saving...') : t('Save')}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form
          id={formId}
          noValidate
          onSubmit={form.handleSubmit((config) =>
            save.mutate({ node: props.node, config })
          )}
        >
          <fieldset
            className='min-w-0 space-y-3 sm:space-y-5'
            disabled={save.isPending}
          >
            <div className='grid items-start gap-4 sm:grid-cols-2'>
              <TrafficNumberField
                name='limit_gb'
                label={t('Monthly traffic limit (GB)')}
                description={t('Use 0 for unlimited traffic. 1 GB = 1,000 MB.')}
                min={0}
                max={1_000_000}
                step={0.001}
              />
              <fieldset className='grid grid-cols-2 items-start gap-3 sm:grid-cols-1'>
                <legend className='mb-3 text-sm font-medium'>
                  {t('Traffic to count')}
                </legend>
                {(['upload', 'download'] as const).map((direction) => (
                  <FormField
                    key={direction}
                    control={form.control}
                    name={direction}
                    render={({ field }) => (
                      <FormItem>
                        <div className='flex items-center gap-2'>
                          <FormControl>
                            <Checkbox
                              ref={field.ref}
                              checked={field.value}
                              disabled={save.isPending}
                              onCheckedChange={(value) => {
                                field.onChange(value)
                                if (
                                  direction === 'upload' &&
                                  form.formState.errors.download
                                ) {
                                  void form.trigger('download')
                                }
                              }}
                            />
                          </FormControl>
                          <FormLabel>
                            {direction === 'upload'
                              ? t('Outbound traffic')
                              : t('Inbound traffic')}
                          </FormLabel>
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </fieldset>
            </div>
            <div className='space-y-2 border-t pt-4'>
              <div className='grid grid-cols-2 items-start gap-3 sm:grid-cols-3 sm:gap-4'>
                <TrafficNumberField
                  name='reset_day'
                  label={t('Monthly reset day')}
                  min={1}
                  max={31}
                />
                <FormField
                  control={form.control}
                  name='reset_time'
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('Reset time')}</FormLabel>
                      <FormControl>
                        <Input type='time' {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name='utc_offset_minutes'
                  render={({ field }) => (
                    <FormItem className='col-span-2 sm:col-span-1'>
                      <FormLabel>{t('UTC offset')}</FormLabel>
                      <FormControl>
                        <NativeSelect
                          className='w-full'
                          {...field}
                          onChange={(event) =>
                            field.onChange(Number(event.target.value))
                          }
                        >
                          {offsets.map((offset) => (
                            <NativeSelectOption key={offset} value={offset}>
                              {utcOffset(offset)}
                            </NativeSelectOption>
                          ))}
                        </NativeSelect>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <p className='text-muted-foreground text-sm'>
                {t('Shorter months reset on the last day.')}
              </p>
            </div>
            <div className='grid items-start gap-4 border-t pt-4 sm:grid-cols-[1fr_2fr]'>
              <TrafficNumberField
                name='warning_percent'
                label={t('Warning threshold (%)')}
                min={1}
                max={99}
              />
              <FormField
                control={form.control}
                name='notify'
                render={({ field }) => (
                  <FormItem>
                    <div className='flex items-center justify-between gap-2'>
                      <FormLabel>{t('Send traffic alerts')}</FormLabel>
                      <FormControl>
                        <Switch
                          ref={field.ref}
                          checked={field.value}
                          disabled={save.isPending}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </div>
                    <FormDescription>
                      {t(
                        'Notify super administrators at the warning threshold and at the limit. Routing is unaffected.'
                      )}
                    </FormDescription>
                  </FormItem>
                )}
              />
            </div>
          </fieldset>
        </form>
      </Form>
    </Dialog>
  )
}
