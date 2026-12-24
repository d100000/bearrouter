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
import { useMutation, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import {
  ModelRowsEditor,
  parseModelRows,
  QueryContent,
  toModelRowDrafts,
  type ModelRowDraft,
  type ModelRowField,
} from '@/features/subscriptions/admin-ui'
import { useSubscriptionModels } from '@/features/subscriptions/hooks/use-admin-plans'
import { handleServerError } from '@/lib/handle-server-error'

import { getUserModelRatios, updateUserModelRatios } from '../../api'
import type { UserModelRatio } from '../../types'

type UserModelRatiosDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: { id: number; username: string }
  onSaved?: () => void
}

/** The user's own price multipliers, one row per model. */
export function UserModelRatiosDialog(props: UserModelRatiosDialogProps) {
  const { t } = useTranslation()
  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Model ratios of {{username}}', {
        username: props.user.username,
      })}
      description={t(
        'Multiplies the balance price of a model for this user only. It wins over the VIP discount and never changes subscription usage.'
      )}
    >
      <RatiosContent {...props} />
    </Dialog>
  )
}

/** Mounted while the dialog is open, so the form always starts from saved data. */
function RatiosContent(props: UserModelRatiosDialogProps) {
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['users', 'model-ratios', props.user.id],
    queryFn: () => getUserModelRatios(props.user.id),
    gcTime: 0,
  })
  return (
    <QueryContent query={query}>
      {(ratios) => <RatiosForm {...props} ratios={ratios} />}
    </QueryContent>
  )
}

function RatiosForm(
  props: UserModelRatiosDialogProps & { ratios: UserModelRatio[] }
) {
  const { t } = useTranslation()
  const models = useSubscriptionModels()
  const [rows, setRows] = useState<ModelRowDraft<'ratio'>[]>(() =>
    toModelRowDrafts(props.ratios, ['ratio'])
  )
  const fields = useMemo(
    (): ModelRowField<'ratio'>[] => [
      { key: 'ratio', label: t('Ratio'), min: 0.01, max: 100, step: 0.01 },
    ],
    [t]
  )
  const parsed = parseModelRows(rows, fields)

  const mutation = useMutation({
    mutationFn: (ratios: UserModelRatio[]) =>
      updateUserModelRatios(props.user.id, ratios),
    onSuccess: () => {
      toast.success(t('Model ratios saved'))
      props.onSaved?.()
      props.onOpenChange(false)
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })

  return (
    <form
      className='space-y-4'
      onSubmit={(event) => {
        event.preventDefault()
        if (parsed) mutation.mutate(parsed)
      }}
    >
      <ModelRowsEditor
        rows={rows}
        onChange={setRows}
        fields={fields}
        models={models.data?.map((item) => item.model) ?? []}
        initialValues={{ ratio: '1' }}
        emptyText={t('No model ratios. This user pays the normal price.')}
      />
      <p className='text-muted-foreground text-xs'>
        {t('0.9 charges 90% of the price. Allowed: 0.01 to 100.')}
      </p>
      <div className='flex justify-end gap-2'>
        <Button
          type='button'
          variant='outline'
          onClick={() => props.onOpenChange(false)}
        >
          {t('Cancel')}
        </Button>
        <Button type='submit' disabled={!parsed || mutation.isPending}>
          {mutation.isPending ? t('Saving...') : t('Save changes')}
        </Button>
      </div>
    </form>
  )
}
