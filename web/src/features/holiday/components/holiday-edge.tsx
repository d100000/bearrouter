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
import { useEffect, useRef } from 'react'

import { useHolidayScene } from '../context'
import type { PileKind } from '../lib/ledges'
import type { HolidayTarget } from '../lib/targets'
import { HolidayCanvas } from './holiday-canvas'

function HolidayDecoration(props: {
  kind: HolidayTarget['kind']
  className?: string
}) {
  const { targets } = useHolidayScene()
  const { kind } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas) return targets.add({ canvas, kind })
  }, [targets, kind])

  return <HolidayCanvas ref={canvasRef} className={props.className} />
}

/**
 * Lets snow, petals or leaves gather on the element around it: on the letters
 * of a heading, or on the upper edge of a button, a box or a line. The element
 * must be positioned and must not clip what is above it.
 */
export function HolidayPile(props: { kind: PileKind }) {
  const { theme, parts } = useHolidayScene()
  if (!theme || !parts.includes('pile')) return null
  return <HolidayDecoration kind={props.kind} className='absolute z-1' />
}

/**
 * The drawing in the corner of the box around it, behind the content of the
 * box. The box must be positioned and isolated.
 */
export function HolidayCorner() {
  const { theme, parts } = useHolidayScene()
  if (!theme || !parts.includes('corner')) return null
  return (
    <HolidayDecoration
      kind='corner'
      className='absolute inset-0 -z-1 size-full'
    />
  )
}
