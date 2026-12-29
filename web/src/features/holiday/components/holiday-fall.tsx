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

import { whenPageSettled } from '@/lib/page-opening'

import { useHolidayScene } from '../context'
import { HolidayCanvas } from './holiday-canvas'

/**
 * What drifts over the page, behind its content, and the engine that draws all
 * parts of the theme. The engine loads only while a theme has something to
 * draw, and only once the page has loaded and its first screen has come to
 * rest.
 */
export function HolidayFall(props: { className?: string }) {
  const { theme, amount, parts, targets } = useHolidayScene()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const falling = parts.includes('fall')
  // Without any part, as when a visitor switched the motion effects off, the
  // engine would only run for nothing.
  const drawing = parts.length > 0

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !theme || !drawing) return
    let left = false
    let dispose = () => {}
    // After the page itself: the engine is not part of what a visitor came for.
    whenPageSettled()
      .then(() => (left ? null : import('../lib/stage')))
      .then((engine) => {
        if (left || !engine) return
        const { HolidayStage } = engine
        const stage = new HolidayStage(canvas, {
          theme,
          amount,
          falling,
          targets,
        })
        dispose = () => stage.dispose()
      })
      // The page works the same without its decoration.
      .catch(() => undefined)
    return () => {
      left = true
      dispose()
    }
  }, [theme, amount, falling, drawing, targets])

  if (!theme) return null
  return <HolidayCanvas ref={canvasRef} className={props.className} />
}
