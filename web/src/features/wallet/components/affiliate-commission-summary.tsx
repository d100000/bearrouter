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
import { useTranslation } from 'react-i18next'

import { StatusBadge } from '@/components/status-badge'
import { formatQuota } from '@/lib/format'

import { formatAffiliateRatio, nextAffiliateLevel } from '../lib/affiliate'
import type { AffiliateCommission } from '../types'

interface AffiliateCommissionSummaryProps {
  commission: AffiliateCommission
  /** How many people the account has invited. */
  invites: number
}

/** The commission an inviter earns on invitee consumption, and the next level. */
export function AffiliateCommissionSummary(
  props: AffiliateCommissionSummaryProps
) {
  const { t, i18n } = useTranslation()
  const commission = props.commission
  const next =
    commission.auto_upgrade && !commission.level_locked
      ? nextAffiliateLevel(commission, props.invites)
      : undefined
  const requirements: string[] = []
  if (next?.consumed) {
    requirements.push(
      t('invitee spending {{current}} of {{required}}', {
        current: formatQuota(next.consumed.current),
        required: formatQuota(next.consumed.required),
      })
    )
  }
  if (next?.invites) {
    requirements.push(
      t('{{current}} of {{required}} invites', {
        current: next.invites.current,
        required: next.invites.required,
      })
    )
  }

  return (
    <div className='flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t pt-3 text-xs lg:col-span-3'>
      <span className='flex min-w-0 items-center gap-1.5 font-medium'>
        {commission.level_name ? (
          <StatusBadge
            label={commission.level_name}
            variant='info'
            copyable={false}
          />
        ) : null}
        {t('You earn {{ratio}} of what the people you invited spend.', {
          ratio: formatAffiliateRatio(commission.ratio, i18n.language),
        })}
      </span>
      <span className='text-muted-foreground'>
        {t('Invitee spending')}:{' '}
        <span className='text-foreground tabular-nums'>
          {formatQuota(commission.invitee_consumed)}
        </span>
      </span>
      <span className='text-muted-foreground'>
        {t('Commission earned')}:{' '}
        <span className='text-foreground tabular-nums'>
          {formatQuota(commission.commission_total)}
        </span>
      </span>
      {next ? (
        <span className='text-muted-foreground'>
          {t('Next level {{name}} ({{ratio}})', {
            name: next.level.name,
            ratio: formatAffiliateRatio(next.level.ratio, i18n.language),
          })}
          : {requirements.join(' · ')}
        </span>
      ) : null}
    </div>
  )
}
