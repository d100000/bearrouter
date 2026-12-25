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
import { useId, useState } from 'react'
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

function toDraft(dailyLimit: number): string {
  return dailyLimit > 0 ? String(quotaUnitsToEditableAmount(dailyLimit)) : ''
}

/** The switch for paying from the balance, and how much a day may cost. */
export function BalanceUsageControls(props: { usage: BalanceUsage }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const queryClient = useQueryClient()
  const id = useId()
  const { usage } = props
  const savedDraft = toDraft(usage.daily_limit)
  const [draft, setDraft] = useState(savedDraft)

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
    <div className='flex flex-col gap-6'>
      <div className='flex items-center gap-4'>
        <Switch
          id={`${id}-switch`}
          checked={usage.enabled}
          disabled={mutation.isPending}
          onCheckedChange={(enabled) =>
            mutation.mutate({ enabled, daily_limit: usage.daily_limit })
          }
        />
        <Label htmlFor={`${id}-switch`} className='text-sm'>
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
          <Label htmlFor={`${id}-limit`}>
            {t('Daily limit ({{currency}})', { currency: getCurrencyLabel() })}
          </Label>
          <div className='flex gap-3'>
            <Input
              id={`${id}-limit`}
              type='number'
              inputMode='decimal'
              min={0}
              step={getEditableQuotaStep()}
              value={draft}
              placeholder={t('No limit')}
              aria-invalid={!isValid}
              aria-describedby={`${id}-hint`}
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
            id={`${id}-hint`}
            className='text-muted-foreground text-xs tabular-nums'
          >
            {t('Leave empty for no limit. Used today: {{amount}}', {
              amount: formatQuotaAsMoney(usage.used_today, { locale }),
            })}
          </p>
        </form>
      )}
    </div>
  )
}
