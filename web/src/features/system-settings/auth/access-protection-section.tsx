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
import { EmailActivity } from './email-activity'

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
  emailRecipientInterval: 'auth_protection.email_recipient_interval',
  emailRecipientHourly: 'auth_protection.email_recipient_hourly',
  emailRecipientDaily: 'auth_protection.email_recipient_daily',
  emailSourceHourly: 'auth_protection.email_source_hourly',
  emailSourceDaily: 'auth_protection.email_source_daily',
  emailDomainHourly: 'auth_protection.email_domain_hourly',
  emailUnusedMinSent: 'auth_protection.email_unused_min_sent',
  emailUsedMinPercent: 'auth_protection.email_used_min_percent',
  emailVolumeMin: 'auth_protection.email_volume_min',
  emailVolumeMultiple: 'auth_protection.email_volume_multiple',
  emailEscalationEnabled: 'auth_protection.email_escalation_enabled',
} as const

const limitUpTo = (highest: number, message: string) =>
  z.coerce
    .number()
    .int('Enter a whole number')
    .min(0, message)
    .max(highest, message)
const emailCount = limitUpTo(100_000, 'Enter a number from 0 to 100000')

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
  emailRecipientInterval: limitUpTo(3600, 'Enter a number from 0 to 3600'),
  emailRecipientHourly: emailCount,
  emailRecipientDaily: emailCount,
  emailSourceHourly: emailCount,
  emailSourceDaily: emailCount,
  emailDomainHourly: emailCount,
  emailUnusedMinSent: emailCount,
  emailUsedMinPercent: limitUpTo(100, 'Enter a number from 0 to 100'),
  emailVolumeMin: emailCount,
  emailVolumeMultiple: emailCount,
  emailEscalationEnabled: z.boolean(),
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
    emailRecipientInterval: saved['auth_protection.email_recipient_interval'],
    emailRecipientHourly: saved['auth_protection.email_recipient_hourly'],
    emailRecipientDaily: saved['auth_protection.email_recipient_daily'],
    emailSourceHourly: saved['auth_protection.email_source_hourly'],
    emailSourceDaily: saved['auth_protection.email_source_daily'],
    emailDomainHourly: saved['auth_protection.email_domain_hourly'],
    emailUnusedMinSent: saved['auth_protection.email_unused_min_sent'],
    emailUsedMinPercent: saved['auth_protection.email_used_min_percent'],
    emailVolumeMin: saved['auth_protection.email_volume_min'],
    emailVolumeMultiple: saved['auth_protection.email_volume_multiple'],
    emailEscalationEnabled: saved['auth_protection.email_escalation_enabled'],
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
    label: 'Ask an arithmetic question',
    description:
      'A visitor answers a simple sum before the site sends an account email, or before an account is created without one. While Turnstile is on, the question appears only when Turnstile does not load. Each question works once and expires after 10 minutes.',
  },
  {
    name: 'registerBehaviorEnabled',
    label: 'Check typing and pointer movement',
    description:
      'The answer has to be typed by hand, and the page has to see mouse movement, touches or keyboard navigation. This stops simple scripts, not a program that imitates a person; switch it off if real visitors are being rejected.',
  },
] as const

const ESCALATION = {
  name: 'emailEscalationEnabled',
  label: 'Refuse requests that look like abuse',
  description:
    'A sign-up that exceeds these limits is led to third-party accounts; other requests are asked to come back later. While this is off, such requests are only recorded, so you can check the figures first.',
} as const

const EMAIL_LIMITS = [
  {
    title: 'Emails per address',
    description:
      'Sign-up codes, email binding and notification addresses share one count; password resets have their own. 0 means no limit.',
    fields: [
      { name: 'emailRecipientInterval', label: 'Seconds between two emails' },
      { name: 'emailRecipientHourly', label: 'Emails per hour' },
      { name: 'emailRecipientDaily', label: 'Emails per day' },
    ],
  },
  {
    title: 'Signs of abuse',
    description:
      'Visitors are counted by network, signed-in users by account. Common mail providers are left out of the domain limit. A network gets half when the question replaced Turnstile. 0 means no limit.',
    fields: [
      { name: 'emailSourceHourly', label: 'Emails per network and hour' },
      { name: 'emailSourceDaily', label: 'Emails per network and day' },
      { name: 'emailDomainHourly', label: 'Sign-ups per mail domain and hour' },
    ],
  },
  {
    title: 'Site-wide alert',
    description:
      'The root user is notified when either condition is met within an hour. The alert ends an hour after the activity is back to normal. A minimum of 0 switches a condition off.',
    fields: [
      { name: 'emailUnusedMinSent', label: 'Minimum sign-up codes sent' },
      { name: 'emailUsedMinPercent', label: 'Entered codes below (%)' },
      { name: 'emailVolumeMin', label: 'Minimum emails sent' },
      { name: 'emailVolumeMultiple', label: 'Times the usual volume' },
    ],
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

  const renderSwitch = (
    item: (typeof SWITCHES)[number] | typeof ESCALATION
  ) => (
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
                (item.name === 'registerBehaviorEnabled' && !challengeEnabled)
              }
            />
          </FormControl>
        </SettingsSwitchItem>
      )}
    />
  )

  return (
    <SettingsSection title={t('Sign-in and Sign-up Protection')}>
      <Form {...form}>
        <SettingsForm onSubmit={form.handleSubmit(onSubmit)} autoComplete='off'>
          <SettingsPageFormActions
            onSave={form.handleSubmit(onSubmit)}
            isSaving={busy}
          />
          {SWITCHES.map(renderSwitch)}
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
          {EMAIL_LIMITS.map((group) => (
            <fieldset key={group.title} className='space-y-3 border-t pt-6'>
              <legend className='sr-only'>{t(group.title)}</legend>
              <div>
                <h4 aria-hidden='true' className='text-sm font-medium'>
                  {t(group.title)}
                </h4>
                <p className='text-muted-foreground mt-1 text-xs'>
                  {t(group.description)}
                </p>
              </div>
              <div className='grid gap-6 sm:grid-cols-2 lg:grid-cols-4'>
                {group.fields.map((item) => (
                  <FormField
                    key={item.name}
                    control={form.control}
                    name={item.name}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t(item.label)}</FormLabel>
                        <FormControl>
                          <Input type='number' min={0} step={1} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </fieldset>
          ))}
          {renderSwitch(ESCALATION)}
        </SettingsForm>
      </Form>
      <EmailActivity />
    </SettingsSection>
  )
}
