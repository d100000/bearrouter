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

import { cn } from '@/lib/utils'

export type FigureItem = {
  label: string
  value: ReactNode
  /** One short line under the value. */
  hint?: ReactNode
  /** Draw the value in the danger color, for example a loss. */
  negative?: boolean
}

/** Headline numbers side by side, separated by whitespace instead of cards. */
export function FigureRow(props: {
  items: FigureItem[]
  size?: 'default' | 'small'
  'aria-label'?: string
}) {
  return (
    <dl
      aria-label={props['aria-label']}
      className='grid min-w-0 grid-cols-2 gap-x-6 gap-y-6 lg:grid-cols-4'
    >
      {props.items.map((item) => (
        <div key={item.label} className='min-w-0'>
          <dt className='text-muted-foreground text-xs font-semibold'>
            {item.label}
          </dt>
          <dd
            className={cn(
              'mt-1.5 leading-tight font-normal break-words',
              props.size === 'small'
                ? 'text-xl sm:text-2xl'
                : 'text-2xl sm:text-4xl',
              item.negative && 'text-destructive'
            )}
          >
            {item.value}
          </dd>
          {item.hint ? (
            <dd className='text-muted-foreground mt-1 text-xs leading-5'>
              {item.hint}
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  )
}
