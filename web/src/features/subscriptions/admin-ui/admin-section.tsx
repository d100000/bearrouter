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

/** One block of an admin page: a heading, an optional note and its content. */
export function AdminSection(props: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cn('min-w-0 space-y-4', props.className)}>
      <div className='flex flex-wrap items-start justify-between gap-x-4 gap-y-2'>
        <div className='min-w-0 space-y-1'>
          <h3 className='text-lg leading-tight font-normal sm:text-xl'>
            {props.title}
          </h3>
          {props.description ? (
            <p className='text-muted-foreground max-w-prose text-xs leading-5'>
              {props.description}
            </p>
          ) : null}
        </div>
        {props.actions}
      </div>
      {props.children}
    </section>
  )
}
