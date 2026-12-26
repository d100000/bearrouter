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

import { BearOrbit } from '@/components/bear-orbit'
import { cn } from '@/lib/utils'

type ErrorPageProps = {
  /** Status code, or a word where there is none. */
  code?: string
  title: string
  description?: ReactNode
  /** Buttons; one of them at most is filled. */
  children?: ReactNode
  className?: string
}

/** The bear, one big figure, one sentence and a way out. */
export function ErrorPage(props: ErrorPageProps) {
  return (
    <div
      className={cn(
        'flex min-h-svh w-full flex-col items-center justify-center gap-6 px-4 py-15 text-center',
        props.className
      )}
    >
      <BearOrbit className='h-72 w-full max-w-160' />
      {props.code && <h1 className='type-display'>{props.code}</h1>}
      <div className='flex flex-col gap-3'>
        <p className='type-heading-2xs'>{props.title}</p>
        {props.description && (
          <p className='text-muted-foreground max-w-120 text-sm'>
            {props.description}
          </p>
        )}
      </div>
      {props.children && (
        <div className='mt-3 flex flex-wrap items-center justify-center gap-3'>
          {props.children}
        </div>
      )}
    </div>
  )
}
