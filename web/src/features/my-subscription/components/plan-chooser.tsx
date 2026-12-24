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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { ErrorState } from '@/components/error-state'
import { Skeleton } from '@/components/ui/skeleton'
import {
  PlanCards,
  publicPlansQueryOptions,
  type PlanPeriod,
} from '@/features/plans'

import type { SubscriptionCheckout } from '../hooks/use-subscription-checkout'

type PlanChooserProps = {
  checkout: SubscriptionCheckout
  /** Billing period to start with. */
  period?: PlanPeriod
  compact?: boolean
}

/** The plans on sale; choosing one opens its checkout. */
export function PlanChooser(props: PlanChooserProps) {
  const { t } = useTranslation()
  const query = useQuery(publicPlansQueryOptions)
  const [period, setPeriod] = useState<PlanPeriod>(props.period ?? 'month')

  if (query.isPending) return <Skeleton className='h-80 w-full' />
  if (query.isError) {
    return (
      <ErrorState
        title={t('Plans could not be loaded')}
        onRetry={() => void query.refetch()}
      />
    )
  }
  if (query.data.length === 0) {
    return (
      <EmptyState
        title={t('No plans are on sale')}
        description={t('You can still use every model with your balance.')}
      />
    )
  }
  return (
    <PlanCards
      plans={query.data}
      period={period}
      onPeriodChange={setPeriod}
      onSelect={props.checkout.openNew}
      compact={props.compact}
    />
  )
}
