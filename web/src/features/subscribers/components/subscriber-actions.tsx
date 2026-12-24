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
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { SubscriptionWindowKey } from '@/features/plans'
import type { PickedUser } from '@/features/subscriptions/admin-ui'
import { UserModelRatiosDialog } from '@/features/users/components/dialogs/user-model-ratios-dialog'

import { SUBSCRIBERS_QUERY_KEY } from '../api'
import { useSubscriberAction } from '../hooks/use-subscriber-action'
import { getWindowLabels } from '../lib/labels'
import { GrantSubscriptionDialog } from './grant-subscription-dialog'

type OpenAction = 'grant' | 'extend' | 'reset' | 'stop' | 'ratios'

const WINDOW_KEYS: SubscriptionWindowKey[] = ['5h', 'week', 'month']
const MAX_EXTEND_DAYS = 3650

/** What an administrator can do for one user. Each action asks to confirm. */
export function SubscriberActions(props: {
  user: PickedUser
  hasSubscription: boolean
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState<OpenAction | null>(null)
  const close = () => setOpen(null)

  return (
    <div className='flex flex-wrap gap-2'>
      <Button size='sm' variant='outline' onClick={() => setOpen('grant')}>
        {t('Grant subscription')}
      </Button>
      {props.hasSubscription ? (
        <>
          <Button size='sm' variant='outline' onClick={() => setOpen('extend')}>
            {t('Extend')}
          </Button>
          <Button size='sm' variant='outline' onClick={() => setOpen('reset')}>
            {t('Reset windows')}
          </Button>
        </>
      ) : null}
      <Button size='sm' variant='outline' onClick={() => setOpen('ratios')}>
        {t('Own model ratios')}
      </Button>
      {props.hasSubscription ? (
        <Button size='sm' variant='destructive' onClick={() => setOpen('stop')}>
          {t('Stop subscription')}
        </Button>
      ) : null}

      {open === 'grant' ? (
        <GrantSubscriptionDialog user={props.user} onClose={close} />
      ) : null}
      {open === 'extend' ? (
        <ExtendDialog user={props.user} onClose={close} />
      ) : null}
      {open === 'reset' ? (
        <ResetWindowsDialog user={props.user} onClose={close} />
      ) : null}
      {open === 'stop' ? (
        <StopDialog user={props.user} onClose={close} />
      ) : null}
      <UserModelRatiosDialog
        open={open === 'ratios'}
        onOpenChange={(next) => {
          if (!next) close()
        }}
        user={props.user}
        onSaved={() =>
          void queryClient.invalidateQueries({
            queryKey: SUBSCRIBERS_QUERY_KEY,
          })
        }
      />
    </div>
  )
}

type ActionDialogProps = { user: PickedUser; onClose: () => void }

function ExtendDialog(props: ActionDialogProps) {
  const { t } = useTranslation()
  const mutation = useSubscriberAction(props.onClose)
  const [text, setText] = useState('30')
  const days = Number(text)
  const valid = Number.isInteger(days) && days >= 1 && days <= MAX_EXTEND_DAYS

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={t('Extend the subscription of {{username}}', {
        username: props.user.username,
      })}
      desc={t('Moves the end date. The quota windows stay as they are.')}
      confirmText={t('Extend')}
      disabled={!valid}
      isLoading={mutation.isPending}
      handleConfirm={() =>
        mutation.mutate({
          userId: props.user.id,
          body: { action: 'extend', days },
        })
      }
    >
      <div className='space-y-1.5'>
        <Label htmlFor='extend-days'>{t('Days to add')}</Label>
        <Input
          id='extend-days'
          type='number'
          min={1}
          max={MAX_EXTEND_DAYS}
          value={text}
          aria-invalid={!valid}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
    </ConfirmDialog>
  )
}

function ResetWindowsDialog(props: ActionDialogProps) {
  const { t } = useTranslation()
  const mutation = useSubscriberAction(props.onClose)
  const [windows, setWindows] = useState(WINDOW_KEYS)
  const labels = getWindowLabels(t)

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={t('Reset quota windows of {{username}}', {
        username: props.user.username,
      })}
      desc={t('The used quota of the chosen windows goes back to zero.')}
      confirmText={t('Reset windows')}
      disabled={windows.length === 0}
      isLoading={mutation.isPending}
      handleConfirm={() =>
        mutation.mutate({
          userId: props.user.id,
          body: { action: 'reset', windows },
        })
      }
    >
      <div className='flex flex-wrap gap-5'>
        {WINDOW_KEYS.map((key) => (
          <Label key={key} className='gap-2 font-normal'>
            <Checkbox
              checked={windows.includes(key)}
              onCheckedChange={(checked) =>
                setWindows((current) =>
                  WINDOW_KEYS.filter((item) =>
                    item === key ? checked : current.includes(item)
                  )
                )
              }
            />
            {labels[key]}
          </Label>
        ))}
      </div>
    </ConfirmDialog>
  )
}

function StopDialog(props: ActionDialogProps) {
  const { t } = useTranslation()
  const mutation = useSubscriberAction(props.onClose)
  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={t('Stop the subscription of {{username}}?', {
        username: props.user.username,
      })}
      desc={t(
        'The subscription ends now and later requests are paid from the balance. The payment is not refunded.'
      )}
      confirmText={t('Stop subscription')}
      destructive
      isLoading={mutation.isPending}
      handleConfirm={() =>
        mutation.mutate({ userId: props.user.id, body: { action: 'stop' } })
      }
    />
  )
}
