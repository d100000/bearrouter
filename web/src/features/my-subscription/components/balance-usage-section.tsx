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
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { formatQuotaAsMoney } from '@/features/plans'
import { getCurrencyLabel } from '@/lib/currency'
import {
  getEditableQuotaStep,
  parseQuotaFromDollars,
  quotaUnitsToEditableAmount,
} from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import { MY_SUBSCRIPTION_KEY, updateBalanceUsage } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import type { BalanceUsage } from '../types'
import { Section } from './stat'

/** Other pages link here to let someone switch pay-as-you-go on. */
export const BALANCE_USAGE_ANCHOR = 'balance-usage'

function toDraft(dailyLimit: number): string {
  return dailyLimit > 0 ? String(quotaUnitsToEditableAmount(dailyLimit)) : ''
}

export function BalanceUsageSection(props: { usage: BalanceUsage }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const queryClient = useQueryClient()
  const { usage } = props
  const savedDraft = toDraft(usage.daily_limit)
  const [draft, setDraft] = useState(savedDraft)

  // The block only exists once the overview has loaded, too late for the
  // browser to follow the link by itself.
  useEffect(() => {
    if (window.location.hash !== `#${BALANCE_USAGE_ANCHOR}`) return
    document.getElementById(BALANCE_USAGE_ANCHOR)?.scrollIntoView()
  }, [])

  const mutation = useMutation({
    mutationFn: updateBalanceUsage,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: MY_SUBSCRIPTION_KEY })
      toast.success(t('Saved'))
    },
    onError: (error) =>
      handleServerError(error, t('The setting could not be saved')),
  })

  const amount = draft.trim() === '' ? 0 : Number(draft)
  const isValid = Number.isFinite(amount) && amount >= 0
  const saveLimit = () => {
    if (!isValid) return
    mutation.mutate({
      enabled: usage.enabled,
      daily_limit: parseQuotaFromDollars(amount),
    })
  }

  return (
    <Section
      id={BALANCE_USAGE_ANCHOR}
      title={t('Balance usage')}
      description={t(
        'When your subscription quota is used up, or a model is not included in your plan, requests continue on a pay-as-you-go basis from your balance.'
      )}
    >
      <div className='flex items-center gap-4'>
        <Switch
          id='balance-usage-switch'
          checked={usage.enabled}
          disabled={mutation.isPending}
          onCheckedChange={(enabled) =>
            mutation.mutate({ enabled, daily_limit: usage.daily_limit })
          }
        />
        <Label htmlFor='balance-usage-switch' className='text-sm'>
          {usage.enabled
            ? t('On: requests beyond your subscription use your balance')
            : t('Off: requests beyond your subscription are refused')}
        </Label>
      </div>

      {usage.enabled && (
        <form
          className='flex max-w-md flex-col gap-1.5'
          onSubmit={(event) => {
            event.preventDefault()
            saveLimit()
          }}
        >
          <Label htmlFor='balance-daily-limit'>
            {t('Daily limit ({{currency}})', { currency: getCurrencyLabel() })}
          </Label>
          <div className='flex gap-3'>
            <Input
              id='balance-daily-limit'
              type='number'
              inputMode='decimal'
              min={0}
              step={getEditableQuotaStep()}
              value={draft}
              placeholder={t('No limit')}
              aria-invalid={!isValid}
              aria-describedby='balance-daily-limit-hint'
              onChange={(event) => setDraft(event.target.value)}
            />
            <Button
              type='submit'
              variant='outline'
              disabled={!isValid || draft === savedDraft || mutation.isPending}
            >
              {t('Save')}
            </Button>
          </div>
          <p
            id='balance-daily-limit-hint'
            className='text-muted-foreground text-xs tabular-nums'
          >
            {t('Leave empty for no limit. Used today: {{amount}}', {
              amount: formatQuotaAsMoney(usage.used_today, { locale }),
            })}
          </p>
        </form>
      )}
    </Section>
  )
}
