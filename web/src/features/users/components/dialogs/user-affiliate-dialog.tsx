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
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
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
import { useAffiliateCommission } from '@/features/wallet/hooks/use-affiliate-commission'
import { formatAffiliateRatio } from '@/features/wallet/lib/affiliate'
import { formatQuota } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import { updateUserAffiliate } from '../../api'
import {
  NO_AFFILIATE_LEVEL,
  userAffiliateFormDefaults,
  userAffiliateFormSchema,
  userAffiliatePayload,
  type UserAffiliateFormValues,
} from '../../lib/user-affiliate-form'
import type { User } from '../../types'

interface UserAffiliateDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: Pick<User, 'id' | 'username' | 'affiliate' | 'aff_count'>
  onSuccess: () => void
}

/** Lets an admin set an inviter's level and a commission ratio of their own. */
export function UserAffiliateDialog(props: UserAffiliateDialogProps) {
  const { t, i18n } = useTranslation()
  const affiliate = props.user.affiliate
  const commission = useAffiliateCommission(props.open).data
  const form = useForm<UserAffiliateFormValues>({
    resolver: zodResolver(userAffiliateFormSchema),
    defaultValues: userAffiliateFormDefaults(affiliate),
    // The ratio in force is shown while the admin types.
    mode: 'onChange',
  })

  useEffect(() => {
    if (props.open) form.reset(userAffiliateFormDefaults(affiliate))
  }, [props.open, affiliate, form])

  const levels = commission?.levels ?? []
  const levelItems = [
    { value: NO_AFFILIATE_LEVEL, label: t('No level') },
    ...levels.map((level) => ({
      value: String(level.id),
      label: `${level.name} · ${formatAffiliateRatio(level.ratio, i18n.language)}`,
    })),
  ]
  const values = form.watch()
  const ratioValid = userAffiliateFormSchema.safeParse(values).success
  const level = levels.find((item) => String(item.id) === values.levelId)
  let ratioInForce = level?.ratio ?? commission?.default_ratio
  if (values.ownRatio) {
    ratioInForce = ratioValid ? Number(values.ratio) : undefined
  }
  const saving = form.formState.isSubmitting

  async function onSubmit(submitted: UserAffiliateFormValues) {
    try {
      const result = await updateUserAffiliate(
        props.user.id,
        userAffiliatePayload(submitted)
      )
      if (result.success) {
        toast.success(t('Commission settings saved'))
        props.onOpenChange(false)
        props.onSuccess()
      } else {
        handleServerError(result, t('Failed to save commission settings'))
      }
    } catch (error) {
      handleServerError(error, t('Failed to save commission settings'))
    }
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Commission settings')}
      description={t(
        'The share of invitee spending that {{username}} earns as an inviter.',
        { username: props.user.username }
      )}
      contentHeight='auto'
      bodyClassName='space-y-5'
      footer={
        <>
          <Button
            type='button'
            variant='outline'
            onClick={() => props.onOpenChange(false)}
          >
            {t('Cancel')}
          </Button>
          <Button
            type='button'
            onClick={form.handleSubmit(onSubmit)}
            disabled={saving || !ratioValid}
          >
            {saving ? t('Saving...') : t('Save')}
          </Button>
        </>
      }
    >
      <div className='text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm'>
        <span>
          {t('Invitees')}:{' '}
          <span className='text-foreground tabular-nums'>
            {affiliate?.invite_count ?? props.user.aff_count ?? 0}
          </span>
        </span>
        <span>
          {t('Invitee spending')}:{' '}
          <span className='text-foreground tabular-nums'>
            {formatQuota(affiliate?.invitee_consumed ?? 0)}
          </span>
        </span>
        <span>
          {t('Commission earned')}:{' '}
          <span className='text-foreground tabular-nums'>
            {formatQuota(affiliate?.commission_total ?? 0)}
          </span>
        </span>
      </div>

      <Form {...form}>
        <form
          className='space-y-5'
          onSubmit={form.handleSubmit(onSubmit)}
          autoComplete='off'
        >
          <FormField
            control={form.control}
            name='levelId'
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('Inviter level')}</FormLabel>
                <Select
                  items={levelItems}
                  value={field.value}
                  onValueChange={(value) =>
                    field.onChange(value ?? NO_AFFILIATE_LEVEL)
                  }
                >
                  <FormControl>
                    <SelectTrigger className='w-full'>
                      <SelectValue />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent alignItemWithTrigger={false}>
                    <SelectGroup>
                      {levelItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name='levelLocked'
            render={({ field }) => (
              <FormItem className='flex items-center justify-between gap-4'>
                <div className='space-y-1'>
                  <FormLabel>{t('Lock this level')}</FormLabel>
                  <FormDescription className='text-xs'>
                    {t(
                      'A locked level is not upgraded automatically. Without the lock, the level rises as soon as the thresholds of a higher one are met.'
                    )}
                  </FormDescription>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          <div className='space-y-2'>
            <FormField
              control={form.control}
              name='ownRatio'
              render={({ field }) => (
                <FormItem className='flex items-center justify-between gap-4'>
                  <div className='space-y-1'>
                    <FormLabel>{t('Ratio for this user only')}</FormLabel>
                    <FormDescription className='text-xs'>
                      {t('Comes before the level ratio and the default ratio.')}
                    </FormDescription>
                  </div>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={(checked) => {
                        field.onChange(checked)
                        void form.trigger('ratio')
                      }}
                    />
                  </FormControl>
                </FormItem>
              )}
            />
            {values.ownRatio ? (
              <FormField
                control={form.control}
                name='ratio'
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        type='number'
                        min={0}
                        max={100}
                        step={0.01}
                        aria-label={t('Commission ratio (%)')}
                        placeholder={t('Commission ratio (%)')}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage className='text-xs' />
                  </FormItem>
                )}
              />
            ) : null}
          </div>
        </form>
      </Form>

      {ratioInForce === undefined ? null : (
        <p className='text-sm'>
          {t('Ratio in force after saving: {{ratio}}', {
            ratio: formatAffiliateRatio(ratioInForce, i18n.language),
          })}
        </p>
      )}
    </Dialog>
  )
}
