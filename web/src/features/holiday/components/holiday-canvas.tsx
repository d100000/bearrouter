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
import type { Ref } from 'react'

import { cn } from '@/lib/utils'

import { useHolidayScene } from '../context'

/**
 * A picture of the decoration. It never takes the pointer and is hidden from
 * screen readers. The stage marks it as shown once there is something on it;
 * it then comes in slowly, as it arrives after the page a visitor is reading.
 */
export function HolidayCanvas(props: {
  ref: Ref<HTMLCanvasElement>
  className?: string
}) {
  const { leaving } = useHolidayScene()
  return (
    <canvas
      ref={props.ref}
      aria-hidden='true'
      className={cn(
        'pointer-events-none opacity-0 transition-opacity duration-300 motion-reduce:transition-none',
        !leaving && 'data-shown:opacity-100 data-shown:duration-1000',
        props.className
      )}
    />
  )
}
