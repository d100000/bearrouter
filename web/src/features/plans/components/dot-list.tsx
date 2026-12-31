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
import { cn } from '@/lib/utils'

/** Short statements, each behind the violet dot of the site. */
export function DotList(props: { items: string[]; className?: string }) {
  return (
    <ul
      className={cn('flex flex-wrap gap-x-7 gap-y-2 text-sm', props.className)}
    >
      {props.items.map((item) => (
        <li key={item} className='flex min-w-0 items-baseline gap-2.5'>
          <span
            aria-hidden='true'
            className='bg-primary size-1.5 shrink-0 -translate-y-0.5 rounded-full'
          />
          <span className='min-w-0'>{item}</span>
        </li>
      ))}
    </ul>
  )
}
