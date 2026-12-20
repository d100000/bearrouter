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
import { useEffect } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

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
import { Switch } from '@/components/ui/switch'

import {
  SettingsForm,
  SettingsSwitchContent,
  SettingsSwitchItem,
} from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'
import type { AuthSettings } from '../types'

const MAX_COOLDOWN_MINUTES = 30 * 24 * 60

// The form fields and the options they save to. A field name must not
// contain a dot: the form library reads a dot as a nested path.
const OPTION_KEYS = {
  cooldownEnabled: 'auth_protection.cooldown_enabled',
  failureThreshold: 'auth_protection.failure_threshold',
  firstCooldownMinutes: 'auth_protection.first_cooldown_minutes',
  repeatCooldownMinutes: 'auth_protection.repeat_cooldown_minutes',
  registerChallengeEnabled: 'auth_protection.register_challenge_enabled',
  registerBehaviorEnabled: 'auth_protection.register_behavior_enabled',
} as const

const schema = z.object({
  cooldownEnabled: z.boolean(),
  failureThreshold: z.coerce
    .number()
    .int('Enter a whole number')
    .min(1, 'Enter a number from 1 to 1000')
    .max(1000, 'Enter a number from 1 to 1000'),
  firstCooldownMinutes: z.coerce
    .number()
    .int('Enter a whole number')
    .min(1, 'Enter a number from 1 to 43200')
    .max(MAX_COOLDOWN_MINUTES, 'Enter a number from 1 to 43200'),
  repeatCooldownMinutes: z.coerce
    .number()
    .int('Enter a whole number')
    .min(1, 'Enter a number from 1 to 43200')
    .max(MAX_COOLDOWN_MINUTES, 'Enter a number from 1 to 43200'),
  registerChallengeEnabled: z.boolean(),
  registerBehaviorEnabled: z.boolean(),
})

type Values = z.infer<typeof schema>
type FieldName = keyof typeof OPTION_KEYS
type SavedOptions = Pick<AuthSettings, (typeof OPTION_KEYS)[FieldName]>

const FIELD_NAMES = Object.keys(OPTION_KEYS) as FieldName[]

function toFormValues(saved: SavedOptions): Values {
  return {
    cooldownEnabled: saved['auth_protection.cooldown_enabled'],
    failureThreshold: saved['auth_protection.failure_threshold'],
    firstCooldownMinutes: saved['auth_protection.first_cooldown_minutes'],
    repeatCooldownMinutes: saved['auth_protection.repeat_cooldown_minutes'],
    registerChallengeEnabled:
      saved['auth_protection.register_challenge_enabled'],
    registerBehaviorEnabled: saved['auth_protection.register_behavior_enabled'],
  }
}

const SWITCHES = [
  {
    name: 'cooldownEnabled',
    label: 'Cool down an IP address after repeated failures',
    description:
      'Failed sign-ins and failed sign-up verifications are counted per IP address. Switch this off if your reverse proxy does not pass the real client address, or every visitor shares one count.',
  },
  {
    name: 'registerChallengeEnabled',
    label: 'Ask an arithmetic question at sign-up',
    description:
      'A visitor answers a simple sum before an account is created. Each question works once and expires after 10 minutes.',
  },
  {
    name: 'registerBehaviorEnabled',
    label: 'Check typing and pointer movement at sign-up',
    description:
      'The answer has to be typed by hand, and the page has to see mouse movement, touches or keyboard navigation. This stops simple scripts, not a program that imitates a person; switch it off if real visitors are being rejected.',
  },
] as const

const NUMBERS = [
  {
    name: 'failureThreshold',
    label: 'Failures before a cooldown',
    description: 'Failures less than an hour apart count as one round.',
  },
  {
    name: 'firstCooldownMinutes',
    label: 'First cooldown (minutes)',
    description: 'Applied after the first round of failures.',
  },
  {
    name: 'repeatCooldownMinutes',
    label: 'Repeat cooldown (minutes)',
    description:
      'Applied to every further round until the address stays quiet for 24 hours.',
  },
] as const

export function AccessProtectionSection(props: {
  defaultValues: SavedOptions
}) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const saved = toFormValues(props.defaultValues)
  const form = useForm<Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Values>,
    defaultValues: saved,
  })

  // The page builds a new defaults object on every render, so the form
  // follows the saved values, not the object.
  const savedKey = JSON.stringify(saved)
  useEffect(() => {
    form.reset(JSON.parse(savedKey) as Values)
  }, [savedKey, form])

  async function onSubmit(values: Values) {
    const changed = FIELD_NAMES.filter((name) => values[name] !== saved[name])
    if (changed.length === 0) {
      toast.info(t('No changes to save'))
      return
    }
    for (const name of changed) {
      await updateOption.mutateAsync({
        key: OPTION_KEYS[name],
        value: String(values[name]),
      })
    }
  }

  const challengeEnabled = form.watch('registerChallengeEnabled')
  const busy = updateOption.isPending || form.formState.isSubmitting

  return (
    <SettingsSection title={t('Sign-in and Sign-up Protection')}>
      <Form {...form}>
        <SettingsForm onSubmit={form.handleSubmit(onSubmit)} autoComplete='off'>
          <SettingsPageFormActions
            onSave={form.handleSubmit(onSubmit)}
            isSaving={busy}
          />
          {SWITCHES.map((item) => (
            <FormField
              key={item.name}
              control={form.control}
              name={item.name}
              render={({ field }) => (
                <SettingsSwitchItem>
                  <SettingsSwitchContent>
                    <FormLabel>{t(item.label)}</FormLabel>
                    <FormDescription>{t(item.description)}</FormDescription>
                  </SettingsSwitchContent>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={
                        busy ||
                        (item.name === 'registerBehaviorEnabled' &&
                          !challengeEnabled)
                      }
                    />
                  </FormControl>
                </SettingsSwitchItem>
              )}
            />
          ))}
          <div className='grid gap-6 sm:grid-cols-3'>
            {NUMBERS.map((item) => (
              <FormField
                key={item.name}
                control={form.control}
                name={item.name}
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t(item.label)}</FormLabel>
                    <FormControl>
                      <Input type='number' min={1} step={1} {...field} />
                    </FormControl>
                    <FormDescription>{t(item.description)}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ))}
          </div>
        </SettingsForm>
      </Form>
    </SettingsSection>
  )
}
