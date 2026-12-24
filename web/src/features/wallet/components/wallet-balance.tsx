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

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota } from '@/lib/format'

import type { UserWalletData } from '../types'

type WalletBalanceProps = {
  user: UserWalletData | null
  loading?: boolean
  /** Left out when redemption codes are switched off. */
  onRedeem?: () => void
  onOpenHistory: () => void
}

/** The balance as the largest figure of the page, and what it is for. */
export function WalletBalance(props: WalletBalanceProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)

  return (
    <section className='flex flex-col gap-6'>
      <div className='flex flex-col gap-3'>
        <p className='type-label'>{t('Current Balance')}</p>
        {props.loading && !props.user ? (
          <Skeleton className='h-20 w-64 max-w-full' />
        ) : (
          <p className='type-heading-lg break-all tabular-nums'>
            {formatQuota(props.user?.quota ?? 0)}
          </p>
        )}
        <p className='text-muted-foreground max-w-[42rem] text-xs'>
          {t(
            'Your balance pays for subscriptions, for upgrade differences, and for requests your subscription does not cover.'
          )}
        </p>
      </div>
      <div className='flex flex-wrap gap-3'>
        <Button
          size='lg'
          onClick={() =>
            document
              .getElementById('wallet-add-funds')
              ?.scrollIntoView({ block: 'start' })
          }
        >
          {t('Top up')}
        </Button>
        <Button size='lg' variant='outline' onClick={props.onOpenHistory}>
          {t('Billing History')}
        </Button>
        {props.onRedeem && (
          <Button size='lg' variant='ghost' onClick={props.onRedeem}>
            {t('Redeem a code')}
          </Button>
        )}
      </div>
      <dl className='text-muted-foreground flex flex-wrap gap-x-9 gap-y-2 text-sm tabular-nums'>
        <div className='flex gap-2'>
          <dt>{t('Total Usage')}</dt>
          <dd className='text-foreground'>
            {formatQuota(props.user?.used_quota ?? 0)}
          </dd>
        </div>
        <div className='flex gap-2'>
          <dt>{t('API Requests')}</dt>
          <dd className='text-foreground'>
            {formatNumber(props.user?.request_count ?? 0, locale)}
          </dd>
        </div>
      </dl>
    </section>
  )
}
