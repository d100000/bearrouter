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
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/ui/skeleton'
import { useDisplayLocale } from '@/features/my-subscription/hooks/use-display-locale'
import { localizedField, publicPlansQueryOptions } from '@/features/plans'
import { formatAffiliateRatio } from '@/features/wallet/lib/affiliate'

/** What share of a paid subscription the inviter earns, per plan. */
export function PlanRates() {
  const { t } = useTranslation()
  const { language } = useDisplayLocale()
  const query = useQuery(publicPlansQueryOptions)

  if (query.isPending) return <Skeleton className='h-24 w-full' />
  if (query.isError) {
    return (
      <ErrorState
        className='min-h-40'
        title={t('Plans could not be loaded')}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (query.data.length === 0) {
    return (
      <p className='text-muted-foreground text-sm'>
        {t('No plans are on sale')}
      </p>
    )
  }

  return (
    <dl className='divide-line max-w-xl divide-y'>
      {query.data.map(({ plan }) => (
        <div
          key={plan.id}
          className='flex items-baseline justify-between gap-6 py-3 text-sm'
        >
          <dt className='min-w-0 break-words'>
            {localizedField(plan, 'title', language)}
          </dt>
          <dd className='shrink-0 tabular-nums'>
            {formatAffiliateRatio(plan.commission_ratio ?? 0, language)}
          </dd>
        </div>
      ))}
    </dl>
  )
}
