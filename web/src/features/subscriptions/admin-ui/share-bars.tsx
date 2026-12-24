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
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export type ShareBarItem = {
  id: string | number
  name: ReactNode
  /** Formatted amount shown beside the name. */
  value: string
  /** Share of the whole, 0 to 1. */
  share: number
  /** Formatted share. */
  shareLabel: string
}

/** Ranked parts of a whole: a name, its amount and a thin bar on one baseline. */
export function ShareBars(props: {
  items: ShareBarItem[]
  emptyText?: string
  'aria-label'?: string
}) {
  const { t } = useTranslation()
  if (props.items.length === 0) {
    return (
      <p className='text-muted-foreground py-6 text-sm'>
        {props.emptyText ?? t('No Data')}
      </p>
    )
  }
  return (
    <ul aria-label={props['aria-label']} className='min-w-0 space-y-3'>
      {props.items.map((item) => (
        <li key={item.id} className='min-w-0 space-y-1.5 text-sm'>
          <div className='flex items-baseline justify-between gap-3'>
            <span className='min-w-0 truncate'>{item.name}</span>
            <span className='shrink-0 tabular-nums'>
              {item.value}
              <span className='text-muted-foreground ms-2 inline-block min-w-12 text-end'>
                {item.shareLabel}
              </span>
            </span>
          </div>
          <div aria-hidden='true' className='bg-border h-0.5 w-full'>
            <div
              className='bg-chart-1 h-full'
              style={{
                width: `${Math.min(100, Math.max(0, item.share * 100))}%`,
              }}
            />
          </div>
        </li>
      ))}
    </ul>
  )
}
