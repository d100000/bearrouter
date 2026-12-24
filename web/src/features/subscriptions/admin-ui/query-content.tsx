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
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { LoadingState } from '@/components/loading-state'
import { getServerErrorMessage } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

/**
 * Loading and error state of one query. While another range loads, the previous
 * figures stay visible at reduced opacity, so the page does not jump.
 */
export function QueryContent<TData>(props: {
  query: UseQueryResult<TData>
  children: (data: TData) => ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  if (props.query.data !== undefined) {
    return (
      <div
        aria-busy={props.query.isPlaceholderData}
        className={cn(
          'min-w-0 transition-opacity',
          props.query.isPlaceholderData && 'opacity-50',
          props.className
        )}
      >
        {props.children(props.query.data)}
      </div>
    )
  }
  if (props.query.isError) {
    return (
      <ErrorState
        title={t('Could not load the data')}
        description={getServerErrorMessage(props.query.error)}
        onRetry={() => void props.query.refetch()}
      />
    )
  }
  return <LoadingState />
}
