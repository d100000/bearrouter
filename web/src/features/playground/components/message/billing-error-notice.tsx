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
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { subscriptionOverviewQueryOptions } from '@/features/my-subscription/api'
import { toIntlLocale } from '@/i18n/languages'
import { cn } from '@/lib/utils'

import { getBillingError } from '../../lib/message/billing-error'
import type { Message } from '../../types'

type BillingErrorNoticeProps = {
  message: Message
  className?: string
  actions?: ReactNode
  /** Shown when the error is not about plans, balance or limits. */
  fallback: ReactNode
}

/** Why a request was refused, and the way on. */
export function BillingErrorNotice(props: BillingErrorNoticeProps) {
  const { t, i18n } = useTranslation()
  const { data: overview } = useQuery({
    ...subscriptionOverviewQueryOptions,
    enabled: Boolean(props.message.errorCode),
  })
  const error = getBillingError({
    code: props.message.errorCode,
    metadata: props.message.errorMetadata,
    model: props.message.errorMetadata?.model ?? '',
    hasSubscription: Boolean(overview?.subscription),
    t,
    locale: toIntlLocale(i18n.resolvedLanguage || i18n.language),
  })
  if (!error) return props.fallback

  return (
    <div role='alert' className={cn('flex gap-3 text-sm', props.className)}>
      <span
        aria-hidden='true'
        className={cn(
          'mt-2 size-1.5 shrink-0 rounded-full',
          error.tone === 'limit' ? 'bg-warning' : 'bg-destructive'
        )}
      />
      <div className='flex min-w-0 flex-col gap-1.5'>
        <p className='break-words'>{error.text}</p>
        <div className='-ms-3 flex flex-wrap items-center gap-1.5'>
          {error.actions.map((action) => (
            <Button
              key={action.labelKey}
              variant='ghost'
              size='sm'
              nativeButton={false}
              render={
                <Link
                  to={action.to}
                  hash={action.hash}
                  search={action.search}
                />
              }
            >
              {t(action.labelKey)}
            </Button>
          ))}
        </div>
        {props.actions}
      </div>
    </div>
  )
}
