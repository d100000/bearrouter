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
'use client'

import { Loading03Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Toaster as Sonner, type ToasterProps } from 'sonner'

import { cn } from '@/lib/utils'

function StatusDot(props: { className: string }) {
  return <span className={cn('size-1.5 rounded-full', props.className)} />
}

const Toaster = (props: ToasterProps) => {
  return (
    <Sonner
      theme='dark'
      className='toaster group'
      icons={{
        success: <StatusDot className='bg-success' />,
        info: <StatusDot className='bg-info' />,
        warning: <StatusDot className='bg-warning' />,
        error: <StatusDot className='bg-destructive' />,
        loading: (
          <HugeiconsIcon
            icon={Loading03Icon}
            strokeWidth={2}
            className='size-4 animate-spin'
          />
        ),
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--color-line-strong)',
          '--border-radius': 'var(--radius)',
          fontFamily: 'var(--font-body)',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
