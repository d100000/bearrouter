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
import { useQuery } from '@tanstack/react-query'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import { StaticDataTable } from '@/components/data-table'
import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  getEmailOverview,
  type EmailAlert,
  type EmailOverview,
} from '@/features/auth-cooldown/api'
import { FigureRow } from '@/features/subscriptions/admin-ui'
import { formatTimestamp } from '@/lib/format'

const PURPOSES = [
  { value: 'signup', label: 'Sign-up code' },
  { value: 'password_reset', label: 'Password reset' },
  { value: 'email_binding', label: 'Email binding' },
  { value: 'notification_email', label: 'Notification address' },
] as const

type Totals = NonNullable<EmailOverview['totals']>

function sum(totals: Totals, match: (row: Totals[number]) => boolean) {
  return totals
    .filter(match)
    .reduce((total, current) => total + current.total, 0)
}

function describeAlert(t: TFunction, alert: EmailAlert) {
  return alert.reason === 'codes_unused'
    ? t('{{sent}} sign-up codes sent, {{used}} entered', {
        sent: alert.sent,
        used: alert.used,
      })
    : t('{{sent}} emails sent within an hour, far more than usual', {
        sent: alert.sent,
      })
}

/** What the limits did in the last 24 hours. */
export function EmailActivity() {
  const { t } = useTranslation()
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['auth-cooldown', 'emails'],
    queryFn: getEmailOverview,
  })
  if (query.isPending) return <LoadingState />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  const overview = query.data
  const totals = overview.totals ?? []
  const alerts = overview.alerts ?? []
  const refused = (row: Totals[number]) =>
    row.outcome === 'limited' || row.outcome === 'escalated'
  const flagged = (row: Totals[number]) =>
    row.outcome === 'sent' && row.risk !== ''
  return (
    <section
      aria-labelledby='email-activity'
      className='space-y-5 border-t pt-6'
    >
      <h4 id='email-activity' className='text-sm font-medium'>
        {t('Account emails in the last 24 hours')}
      </h4>
      {overview.active && (
        <Alert variant='destructive'>
          <AlertTitle>{t('Unusual email activity')}</AlertTitle>
          <AlertDescription>
            <p>{describeAlert(t, overview.active)}</p>
            <p>
              {overview.enforced
                ? t('Email sign-up is paused until {{time}}.', {
                    time: formatTimestamp(overview.active.ends_at),
                  })
                : t('Nothing is refused, because refusing is switched off.')}
            </p>
          </AlertDescription>
        </Alert>
      )}
      {!overview.third_party && (
        <p className='text-muted-foreground text-xs'>
          {t(
            'No third-party sign-in is set up, so a visitor whose sign-up is refused can only try again later.'
          )}
        </p>
      )}
      <FigureRow
        size='small'
        items={[
          {
            label: t('Sent'),
            value: sum(totals, (row) => row.outcome === 'sent'),
          },
          { label: t('Refused'), value: sum(totals, refused) },
          {
            label: t('Would have been refused'),
            value: sum(totals, flagged),
            hint: t('Sent, but looked like abuse'),
          },
          {
            label: t('Sign-up codes entered'),
            value: overview.signup_sent
              ? `${Math.round((overview.signup_used / overview.signup_sent) * 100)}%`
              : '—',
            hint: `${overview.signup_used} / ${overview.signup_sent}`,
          },
        ]}
      />
      <StaticDataTable
        data={[...PURPOSES]}
        getRowKey={(row) => row.value}
        columns={[
          { id: 'purpose', header: t('Purpose'), cell: (row) => t(row.label) },
          {
            id: 'sent',
            header: t('Sent'),
            cell: (row) =>
              sum(
                totals,
                (item) => item.purpose === row.value && item.outcome === 'sent'
              ),
          },
          {
            id: 'limited',
            header: t('Address limit reached'),
            cell: (row) =>
              sum(
                totals,
                (item) =>
                  item.purpose === row.value && item.outcome === 'limited'
              ),
          },
          {
            id: 'escalated',
            header: t('Refused as abuse'),
            cell: (row) =>
              sum(
                totals,
                (item) =>
                  item.purpose === row.value && item.outcome === 'escalated'
              ),
          },
          {
            id: 'failed',
            header: t('Delivery failed'),
            cell: (row) =>
              sum(
                totals,
                (item) =>
                  item.purpose === row.value && item.outcome === 'failed'
              ),
          },
        ]}
      />
      {alerts.length > 0 && (
        <div className='space-y-2'>
          <h5 className='text-sm font-medium'>{t('Recent alerts')}</h5>
          <StaticDataTable
            data={alerts}
            getRowKey={(row) => row.id}
            columns={[
              {
                id: 'started',
                header: t('Started at'),
                cell: (row) => formatTimestamp(row.started_at),
              },
              {
                id: 'ended',
                header: t('Ends at'),
                cell: (row) => formatTimestamp(row.ends_at),
              },
              {
                id: 'reason',
                header: t('Reason'),
                cell: (row) => describeAlert(t, row),
              },
            ]}
          />
        </div>
      )}
    </section>
  )
}
