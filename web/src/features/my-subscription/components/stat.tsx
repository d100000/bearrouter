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

/** A labelled figure inside a `<dl>`; whitespace separates it, not a box. */
export function Stat(props: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', props.className)}>
      <dt className='type-label'>{props.label}</dt>
      <dd className='type-figure break-words'>{props.value}</dd>
      {props.hint && (
        <dd className='text-muted-foreground text-xs'>{props.hint}</dd>
      )}
    </div>
  )
}

/** Up to four figures in a row, two on a phone. */
export function StatRow(props: { children: ReactNode; className?: string }) {
  return (
    <dl
      className={cn(
        'grid grid-cols-1 gap-x-9 gap-y-9 min-[420px]:grid-cols-2 lg:grid-cols-4',
        props.className
      )}
    >
      {props.children}
    </dl>
  )
}

/** A titled block of a page. */
export function Section(props: {
  id?: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      id={props.id}
      className={cn('flex min-w-0 scroll-mt-6 flex-col gap-6', props.className)}
    >
      <div className='flex flex-wrap items-start justify-between gap-x-6 gap-y-3'>
        <div className='min-w-0 space-y-1.5'>
          <h3 className='type-heading-2xs'>{props.title}</h3>
          {props.description && (
            <p className='text-muted-foreground max-w-[42rem] text-xs'>
              {props.description}
            </p>
          )}
        </div>
        {props.actions}
      </div>
      {props.children}
    </section>
  )
}
