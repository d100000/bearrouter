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
import { Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { StatusBadge } from '@/components/status-badge'
import { formatAffiliateRatio } from '@/features/wallet/lib/affiliate'
import { formatQuota } from '@/lib/format'

import type { User } from '../types'

interface UserCommissionCellProps {
  user: Pick<User, 'affiliate'>
  /** False leaves out the spending and commission line. Default: true. */
  showTotals?: boolean
}

/** The commission ratio an inviter earns and where it comes from. */
export function UserCommissionCell(props: UserCommissionCellProps) {
  const { t, i18n } = useTranslation()
  const affiliate = props.user.affiliate
  if (!affiliate) {
    return <span className='text-muted-foreground text-sm'>—</span>
  }
  let source = t('Default ratio')
  if (affiliate.custom_ratio != null) source = t('Own ratio')
  else if (affiliate.level_name) source = affiliate.level_name
  const earned =
    props.showTotals !== false &&
    (affiliate.invitee_consumed > 0 || affiliate.commission_total > 0)

  return (
    <div className='min-w-0 space-y-1 text-xs'>
      <div className='flex items-center gap-1.5'>
        <span className='text-sm font-medium tabular-nums'>
          {formatAffiliateRatio(affiliate.ratio, i18n.language)}
        </span>
        <StatusBadge
          label={source}
          variant={affiliate.custom_ratio == null ? 'neutral' : 'info'}
          copyable={false}
        />
        {affiliate.level_locked ? (
          <Lock
            className='text-muted-foreground size-3.5 shrink-0'
            aria-label={t('Level locked')}
          />
        ) : null}
      </div>
      {earned ? (
        <div className='text-muted-foreground truncate'>
          {t('Invitee spending')}:{' '}
          <span className='tabular-nums'>
            {formatQuota(affiliate.invitee_consumed)}
          </span>{' '}
          · {t('Commission')}:{' '}
          <span className='tabular-nums'>
            {formatQuota(affiliate.commission_total)}
          </span>
        </div>
      ) : null}
    </div>
  )
}
