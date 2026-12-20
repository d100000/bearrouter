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
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from 'zod'

import { Alert, AlertDescription } from '@/components/ui/alert'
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
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { AffiliateLevel } from '@/features/wallet/types'
import { formatQuota } from '@/lib/format'

import {
  SettingsForm,
  SettingsSwitchContent,
  SettingsSwitchItem,
} from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

const MAX_LEVELS = 10
const MAX_NAME_LENGTH = 32

const BASIS_OPTIONS = [
  { value: 'consumption', label: 'What the invitees have spent' },
  { value: 'invites', label: 'Number of invitees' },
  { value: 'both', label: 'Both' },
] as const

function isRatio(value: string): boolean {
  const ratio = Number(value)
  return value.trim() !== '' && ratio >= 0 && ratio <= 100
}

function isCount(value: string): boolean {
  return /^\d+$/.test(value.trim()) && Number.isSafeInteger(Number(value))
}

const ratioField = z.string().refine(isRatio, 'Enter a ratio from 0 to 100')

// Number inputs keep the text that was typed, so that an empty or partly
// typed value is reported instead of being read as 0.
const schema = z
  .object({
    enabled: z.boolean(),
    defaultRatio: ratioField,
    autoUpgrade: z.boolean(),
    basis: z.enum(['consumption', 'invites', 'both']),
    levels: z
      .array(
        z.object({
          // The field array keeps its own "id" for React keys.
          levelId: z.number(),
          name: z.string().refine((name) => {
            const length = [...name.trim()].length
            return length > 0 && length <= MAX_NAME_LENGTH
          }, 'Enter a name of at most 32 characters'),
          ratio: ratioField,
          minConsumed: z.string(),
          minInvites: z.string(),
        })
      )
      .max(MAX_LEVELS),
  })
  .superRefine((values, context) => {
    // Only the thresholds the upgrade checks are required: the input of the
    // other one is disabled.
    for (const [index, level] of values.levels.entries()) {
      if (values.basis !== 'invites' && !isCount(level.minConsumed)) {
        context.addIssue({
          code: 'custom',
          path: ['levels', index, 'minConsumed'],
          message: 'Enter a whole number, 0 or more',
        })
      }
      if (values.basis !== 'consumption' && !isCount(level.minInvites)) {
        context.addIssue({
          code: 'custom',
          path: ['levels', index, 'minInvites'],
          message: 'Enter a whole number, 0 or more',
        })
      }
    }
  })

type Values = z.infer<typeof schema>

export type AffiliateCommissionDefaults = {
  enabled: boolean
  defaultRatio: number
  autoUpgrade: boolean
  basis: string
  /** The saved levels as JSON. */
  levels: string
}

function parseLevels(raw: string): AffiliateLevel[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]')
    return Array.isArray(parsed) ? (parsed as AffiliateLevel[]) : []
  } catch {
    return []
  }
}

function toFormValues(defaults: AffiliateCommissionDefaults): Values {
  const basis = BASIS_OPTIONS.find((option) => option.value === defaults.basis)
  return {
    enabled: defaults.enabled,
    defaultRatio: String(defaults.defaultRatio ?? 0),
    autoUpgrade: defaults.autoUpgrade,
    basis: basis?.value ?? 'consumption',
    levels: parseLevels(defaults.levels).map((level) => ({
      levelId: level.id,
      name: level.name ?? '',
      ratio: String(level.ratio ?? 0),
      minConsumed: String(level.min_consumed ?? 0),
      minInvites: String(level.min_invites ?? 0),
    })),
  }
}

/**
 * The options the values are stored in, in the order they are saved. The
 * levels carry the thresholds, so they are saved before the basis that reads
 * them: saved the other way round, every inviter would for a moment qualify
 * for the top level, and an upgrade is never taken back.
 */
function toOptions(values: Values): [key: string, value: string][] {
  const levels: AffiliateLevel[] = values.levels.map((level) => ({
    id: level.levelId,
    name: level.name.trim(),
    ratio: Number(level.ratio),
    min_consumed: isCount(level.minConsumed) ? Number(level.minConsumed) : 0,
    min_invites: isCount(level.minInvites) ? Number(level.minInvites) : 0,
  }))
  return [
    ['affiliate_setting.default_ratio', String(Number(values.defaultRatio))],
    ['affiliate_setting.auto_upgrade_enabled', String(values.autoUpgrade)],
    ['affiliate_setting.levels', JSON.stringify(levels)],
    ['affiliate_setting.upgrade_basis', values.basis],
    ['affiliate_setting.commission_enabled', String(values.enabled)],
  ]
}

const SWITCH_KEY = 'affiliate_setting.commission_enabled'

export function AffiliateCommissionSection(props: {
  defaultValues: AffiliateCommissionDefaults
  complianceConfirmed?: boolean
}) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const saved = toFormValues(props.defaultValues)
  const form = useForm<Values>({
    resolver: zodResolver(schema) as unknown as Resolver<Values>,
    defaultValues: saved,
  })
  const levels = useFieldArray({
    control: form.control,
    name: 'levels',
    keyName: 'key',
  })
  const saving = useRef(false)

  // The page builds a new defaults object on every render, so the form
  // follows the saved values, not the object. Every option that is saved
  // changes them; the form is left alone until the whole save is through, so
  // that a failure halfway keeps what has not been saved yet.
  const savedKey = JSON.stringify(saved)
  useEffect(() => {
    if (!saving.current) form.reset(JSON.parse(savedKey) as Values)
  }, [savedKey, form])

  async function onSubmit(values: Values) {
    const before = new Map(toOptions(saved))
    const updates = toOptions(values).filter(
      ([key, value]) => before.get(key) !== value
    )
    if (updates.length === 0) {
      toast.info(t('No changes to save'))
      return
    }
    // The switch is saved last when it turns the commission on, so that the
    // ratios are in place first, and first when it turns the commission off.
    if (!values.enabled) {
      updates.sort(
        (a, b) => Number(b[0] === SWITCH_KEY) - Number(a[0] === SWITCH_KEY)
      )
    }
    saving.current = true
    try {
      for (const [key, value] of updates) {
        await updateOption.mutateAsync({ key, value })
      }
    } catch {
      // useUpdateOption reports the failure.
    } finally {
      saving.current = false
    }
  }

  const addLevel = () => {
    // An ID is never taken from a saved level, also not from one that was
    // just removed here: the inviters holding it would hold the new level.
    const used = [
      ...toFormValues(props.defaultValues).levels,
      ...form.getValues('levels'),
    ].map((level) => level.levelId)
    levels.append({
      levelId: Math.max(0, ...used) + 1,
      name: '',
      ratio: '0',
      minConsumed: '0',
      minInvites: '0',
    })
  }

  const complianceConfirmed = props.complianceConfirmed !== false
  const busy = updateOption.isPending || form.formState.isSubmitting
  const basis = form.watch('basis')
  const enabled = form.watch('enabled')
  const typedLevels = form.watch('levels')

  return (
    <SettingsSection title={t('Invitation Commission')}>
      <Form {...form}>
        <SettingsForm onSubmit={form.handleSubmit(onSubmit)} autoComplete='off'>
          <SettingsPageFormActions
            onSave={form.handleSubmit(onSubmit)}
            isSaving={busy}
          />
          {!complianceConfirmed ? (
            <Alert variant='destructive'>
              <AlertDescription>
                {t(
                  'The commission requires compliance confirmation in Payment Gateway settings.'
                )}
              </AlertDescription>
            </Alert>
          ) : null}
          <FormField
            control={form.control}
            name='enabled'
            render={({ field }) => (
              <SettingsSwitchItem>
                <SettingsSwitchContent>
                  <FormLabel>
                    {t('Pay inviters a share of what their invitees spend')}
                  </FormLabel>
                  <FormDescription>
                    {t(
                      'Settled every few minutes into the inviter’s reward balance, next to the sign-up rewards. Spending covered by the sign-up gift and spending from before the commission was switched on earn nothing.'
                    )}
                  </FormDescription>
                </SettingsSwitchContent>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={busy || (!complianceConfirmed && !enabled)}
                  />
                </FormControl>
              </SettingsSwitchItem>
            )}
          />
          <FormField
            control={form.control}
            name='defaultRatio'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Default commission ratio (%)')}</FormLabel>
                <FormControl>
                  <Input
                    type='number'
                    min={0}
                    max={100}
                    step={0.01}
                    disabled={busy}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  {t(
                    'For inviters without a level. A ratio set for one user in the user list comes first, then the level, then this value.'
                  )}
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='basis'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Automatic upgrade checks')}</FormLabel>
                <Select
                  items={BASIS_OPTIONS.map((option) => ({
                    value: option.value,
                    label: t(option.label),
                  }))}
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={busy}
                >
                  <FormControl>
                    <SelectTrigger className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {BASIS_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {t(option.label)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
                <FormDescription>
                  {t(
                    'With “Both”, an inviter needs the spending and the number of invitees of a level.'
                  )}
                </FormDescription>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name='autoUpgrade'
            render={({ field }) => (
              <SettingsSwitchItem>
                <SettingsSwitchContent>
                  <FormLabel>{t('Upgrade inviters automatically')}</FormLabel>
                  <FormDescription>
                    {t(
                      'An inviter moves to the highest level whose thresholds are met. A level is never lowered automatically, and a level locked in the user list is left alone.'
                    )}
                  </FormDescription>
                </SettingsSwitchContent>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                    disabled={busy}
                  />
                </FormControl>
              </SettingsSwitchItem>
            )}
          />

          <div className='space-y-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <div>
                <h4 className='text-sm font-medium'>{t('Inviter levels')}</h4>
                <p className='text-muted-foreground text-xs'>
                  {t(
                    'Listed from the lowest level to the highest. Inviters holding a level you remove fall back to the default ratio.'
                  )}
                </p>
              </div>
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={addLevel}
                disabled={busy || levels.fields.length >= MAX_LEVELS}
              >
                <Plus data-icon='inline-start' />
                {t('Add level')}
              </Button>
            </div>
            {levels.fields.length === 0 ? (
              <p className='text-muted-foreground rounded-lg border border-dashed p-4 text-center text-sm'>
                {t('No levels yet. Every inviter earns the default ratio.')}
              </p>
            ) : (
              <ul className='space-y-3'>
                {levels.fields.map((level, index) => (
                  <li
                    key={level.key}
                    className='grid gap-3 rounded-lg border p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,1fr)_minmax(0,0.7fr)_auto] lg:items-start'
                  >
                    <FormField
                      control={form.control}
                      name={`levels.${index}.name`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('Level name')}</FormLabel>
                          <FormControl>
                            <Input
                              maxLength={MAX_NAME_LENGTH}
                              disabled={busy}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`levels.${index}.ratio`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('Ratio (%)')}</FormLabel>
                          <FormControl>
                            <Input
                              type='number'
                              min={0}
                              max={100}
                              step={0.01}
                              disabled={busy}
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`levels.${index}.minConsumed`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('Invitee spending (quota)')}</FormLabel>
                          <FormControl>
                            <Input
                              type='number'
                              min={0}
                              step={1}
                              {...field}
                              disabled={busy || basis === 'invites'}
                            />
                          </FormControl>
                          <FormDescription className='tabular-nums'>
                            {formatQuota(
                              Number(typedLevels[index]?.minConsumed) || 0
                            )}
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`levels.${index}.minInvites`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('Invitees')}</FormLabel>
                          <FormControl>
                            <Input
                              type='number'
                              min={0}
                              step={1}
                              {...field}
                              disabled={busy || basis === 'consumption'}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className='flex items-center gap-1 sm:col-span-2 lg:col-span-1 lg:pt-6'>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon-sm'
                        aria-label={t('Move level {{index}} up', {
                          index: index + 1,
                        })}
                        disabled={busy || index === 0}
                        onClick={() => levels.move(index, index - 1)}
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon-sm'
                        aria-label={t('Move level {{index}} down', {
                          index: index + 1,
                        })}
                        disabled={busy || index === levels.fields.length - 1}
                        onClick={() => levels.move(index, index + 1)}
                      >
                        <ArrowDown />
                      </Button>
                      <Button
                        type='button'
                        variant='ghost'
                        size='icon-sm'
                        aria-label={t('Remove level {{index}}', {
                          index: index + 1,
                        })}
                        disabled={busy}
                        onClick={() => levels.remove(index)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </SettingsForm>
      </Form>
    </SettingsSection>
  )
}
