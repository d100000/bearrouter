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
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import * as z from 'zod'

import { Button } from '@/components/ui/button'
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
import {
  getServerErrorMessage,
  requireServerSuccess,
} from '@/lib/server-error-message'
import { useAuthStore } from '@/stores/auth-store'

import { sendTestEmail } from '../api'
import { SettingsControlGroup } from '../components/settings-form-layout'

type EmailTestFormProps = {
  /** The test uses the saved settings, so it waits until edits are saved. */
  hasUnsavedChanges: boolean
}

export function EmailTestForm(props: EmailTestFormProps) {
  const { t } = useTranslation()
  const ownEmail = useAuthStore((state) => state.auth.user?.email ?? '')
  const form = useForm({
    resolver: zodResolver(
      z.object({
        email: z
          .string()
          .trim()
          .pipe(z.email(t('Invalid email address'))),
      })
    ),
    defaultValues: { email: ownEmail },
  })
  const sendTest = useMutation({
    mutationFn: async (email: string) =>
      requireServerSuccess(await sendTestEmail(email)),
    onSuccess: (_, email) => {
      toast.success(
        t(
          'Test email sent to {{email}}. If it does not arrive, check the spam folder.',
          { email }
        )
      )
    },
    // Keep the reason next to the field while the settings are corrected.
    onError: (error) => {
      form.setError('email', {
        message: getServerErrorMessage(error, t('Failed to send test email')),
      })
    },
  })

  return (
    <Form {...form}>
      <form
        noValidate
        onSubmit={form.handleSubmit((values) => sendTest.mutate(values.email))}
      >
        <SettingsControlGroup>
          <FormField
            control={form.control}
            name='email'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Send a test email')}</FormLabel>
                <div className='flex flex-col gap-2 sm:flex-row'>
                  <FormControl>
                    <Input
                      {...field}
                      type='email'
                      autoComplete='off'
                      placeholder='name@example.com'
                      disabled={sendTest.isPending}
                    />
                  </FormControl>
                  <Button
                    type='submit'
                    variant='outline'
                    className='shrink-0'
                    disabled={props.hasUnsavedChanges || sendTest.isPending}
                  >
                    {sendTest.isPending
                      ? t('Sending...')
                      : t('Send test email')}
                  </Button>
                </div>
                <FormDescription>
                  {props.hasUnsavedChanges
                    ? t('Save your changes before sending a test email')
                    : t(
                        'Sends one real email to this address with the saved settings'
                      )}
                </FormDescription>
                <FormMessage className='break-words' />
              </FormItem>
            )}
          />
        </SettingsControlGroup>
      </form>
    </Form>
  )
}
