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

import type { SubscriptionWindow } from '@/features/plans'
import { useAdminFormat } from '@/features/subscriptions/admin-ui'
import { cn } from '@/lib/utils'

import { getWindowLabels } from '../lib/labels'

function getUsageColor(ratio: number): string {
  if (ratio >= 1) return 'bg-destructive'
  if (ratio >= 0.8) return 'bg-warning'
  return 'bg-primary'
}

/** Used share of the three quota windows; `detailed` adds amounts and resets. */
export function WindowUsage(props: {
  windows: SubscriptionWindow[] | null
  detailed?: boolean
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const labels = getWindowLabels(t)
  if (!props.windows?.length) return <span>-</span>

  return (
    <ul
      className={cn(
        'min-w-0',
        props.detailed ? 'grid gap-6 sm:grid-cols-3' : 'space-y-1.5'
      )}
    >
      {props.windows.map((window) => {
        const limited = window.limit > 0
        const share = limited ? format.share(window.ratio) : t('Unlimited')
        return (
          <li key={window.key} className='min-w-0 space-y-1'>
            <div className='flex items-baseline justify-between gap-3 text-xs'>
              <span className='text-muted-foreground'>
                {labels[window.key]}
              </span>
              <span className='tabular-nums'>{share}</span>
            </div>
            <div
              role='progressbar'
              aria-label={labels[window.key]}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={
                limited ? Math.min(100, Math.round(window.ratio * 100)) : 0
              }
              aria-valuetext={share}
              className='bg-border h-0.5 w-full'
            >
              <div
                className={cn('h-full', getUsageColor(window.ratio))}
                style={{
                  width: limited
                    ? `${Math.min(100, Math.max(0, window.ratio * 100))}%`
                    : 0,
                }}
              />
            </div>
            {props.detailed ? (
              <div className='space-y-0.5 pt-1'>
                <p className='tabular-nums'>
                  {format.quota(window.used)}
                  {limited ? ` / ${format.quota(window.limit)}` : ''}
                </p>
                <p className='text-muted-foreground text-xs'>
                  {window.reset_at > 0
                    ? t('Resets {{time}}', {
                        time: format.dateTime(window.reset_at),
                      })
                    : t('Starts with the next request')}
                </p>
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
