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
import { useMutation, useQuery } from '@tanstack/react-query'
import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import { LoadingState } from '@/components/loading-state'
import { Button } from '@/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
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
import { useIsAdmin } from '@/hooks/use-admin'
import { useStatus } from '@/hooks/use-status'
import { getUserModels } from '@/lib/api'
import dayjs from '@/lib/dayjs'
import { handleServerError } from '@/lib/handle-server-error'
import { requireServerSuccess } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

import { ERROR_MESSAGES } from '../constants'
import { useApiKeyGroups, type ApiKeyGroups } from '../hooks/use-api-key-groups'
import {
  getApiKeyFormDefaultValues,
  getApiKeyFormSchema,
  transformFormDataToPayload,
  type ApiKeyFormValues,
} from '../lib'
import { createKeyAndReveal, type CreatedApiKey } from '../lib/created-key'
import {
  ApiKeyAccessFields,
  ApiKeyExpirationField,
  ApiKeyGroupFields,
  ApiKeyQuotaFields,
} from './api-key-form-fields'

type ApiKeyCreateFormProps = { onCreated: (created: CreatedApiKey) => void }

/** A name and one button; everything else is optional and folded away. */
export function ApiKeyCreateForm(props: ApiKeyCreateFormProps) {
  const isAdmin = useIsAdmin()
  const { status, loading } = useStatus()
  const groups = useApiKeyGroups(isAdmin)

  if (loading || (isAdmin && !groups.isReady)) {
    return <LoadingState className='min-h-32' />
  }
  const useAuto = status?.default_use_auto_group === true
  return (
    <CreateFormFields
      onCreated={props.onCreated}
      groups={isAdmin ? groups : undefined}
      useAutoGroup={useAuto && (!isAdmin || groups.hasAuto)}
    />
  )
}

function CreateFormFields(
  props: ApiKeyCreateFormProps & {
    /** Only administrators choose a group. */
    groups?: ApiKeyGroups
    useAutoGroup: boolean
  }
) {
  const { t } = useTranslation()
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const models = useQuery({
    queryKey: ['user-models'],
    queryFn: async () => requireServerSuccess(await getUserModels()),
    enabled: advancedOpen,
  })
  const form = useForm<ApiKeyFormValues>({
    resolver: zodResolver(getApiKeyFormSchema(t, props.groups?.maxAutoGroups)),
    defaultValues: {
      ...getApiKeyFormDefaultValues(props.useAutoGroup),
      name: `key-${dayjs().format('MMDD-HHmm')}`,
    },
  })
  const creation = useMutation({
    mutationFn: createKeyAndReveal,
    onSuccess: props.onCreated,
    onError: (error) =>
      handleServerError(error, t(ERROR_MESSAGES.CREATE_FAILED)),
  })

  return (
    <Form {...form}>
      <form
        className='flex flex-col gap-6'
        onSubmit={form.handleSubmit(
          (values) => creation.mutate(transformFormDataToPayload(values)),
          // A problem in a folded field would otherwise go unseen.
          () => setAdvancedOpen(true)
        )}
      >
        <FormField
          control={form.control}
          name='name'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Name')}</FormLabel>
              <FormControl>
                <Input {...field} maxLength={50} autoComplete='off' />
              </FormControl>
              <FormDescription>
                {t(
                  'Any name works. One key per app shows what each app spends.'
                )}
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <Collapsible open={advancedOpen} onOpenChange={setAdvancedOpen}>
          <CollapsibleTrigger
            render={<Button type='button' variant='ghost' className='-ms-3' />}
          >
            {t('Advanced')}
            <ChevronDown
              aria-hidden='true'
              className={cn(
                'transition-transform',
                advancedOpen && 'rotate-180'
              )}
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className='flex flex-col gap-6 pt-6'>
              <ApiKeyAccessFields
                form={form}
                models={models.data?.data ?? []}
              />
              <ApiKeyExpirationField form={form} />
              <ApiKeyQuotaFields form={form} />
              {props.groups && (
                <ApiKeyGroupFields form={form} groups={props.groups} />
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
        <div className='flex justify-end'>
          <Button type='submit' disabled={creation.isPending}>
            {creation.isPending ? t('Processing...') : t('Create')}
          </Button>
        </div>
      </form>
    </Form>
  )
}
