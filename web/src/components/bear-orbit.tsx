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
import { useEffect, useRef, type RefObject } from 'react'

import { useHolidayScene } from '@/features/holiday'
import {
  drawOrbitBackdrop,
  drawOrbitDisc,
  drawOrbitLines,
} from '@/lib/orbit-art'
import { ORBIT_DUST } from '@/lib/orbit-dust'
import { cn } from '@/lib/utils'
import { useEffectsStore } from '@/stores/effects-store'

/**
 * The brand's bear over its disc of light, looking towards the pointer. On the
 * home page the blocks gather to the bear over a few fine rings, without the
 * light, and the picture on its disc stands in where a browser cannot draw
 * them. A holiday theme scatters its colours over the disc. A visitor who has
 * switched the motion effects off gets the bear and its disc at rest.
 */
export function BearOrbit(props: {
  /** Tells the blocks of the page where the bear stands. */
  stageRef?: RefObject<HTMLDivElement | null>
  /** Leaves the picture of the bear out, for blocks that form it instead. */
  empty?: boolean
  className?: string
}) {
  const ownRef = useRef<HTMLDivElement>(null)
  const stageRef = props.stageRef ?? ownRef
  const backdropRef = useRef<HTMLCanvasElement>(null)
  const discRef = useRef<HTMLCanvasElement>(null)
  const holiday = useHolidayScene()
  const still = useEffectsStore((state) => state.still)
  const dust =
    holiday.theme && holiday.dust ? ORBIT_DUST[holiday.theme] : undefined

  useEffect(() => {
    const backdrop = backdropRef.current
    const disc = discRef.current
    if (!backdrop) return
    if (!disc) {
      const lines = new ResizeObserver(() => drawOrbitLines(backdrop))
      lines.observe(backdrop)
      return () => lines.disconnect()
    }
    const observer = new ResizeObserver(() => {
      drawOrbitBackdrop(backdrop)
      drawOrbitDisc(disc, dust)
    })
    observer.observe(backdrop)
    // The disc rests while nobody sees it, and always without motion.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return () => observer.disconnect()
    }
    const sight = new IntersectionObserver(([entry]) => {
      disc.style.animationPlayState = entry.isIntersecting ? '' : 'paused'
    })
    sight.observe(backdrop)
    return () => {
      observer.disconnect()
      sight.disconnect()
    }
  }, [dust, props.empty])

  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

    const look = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || reducedMotion.matches) return
      const box = stage.getBoundingClientRect()
      if (box.bottom < 0 || box.top > window.innerHeight) return
      const x = (event.clientX - box.left - box.width / 2) / window.innerWidth
      const y = (event.clientY - box.top - box.height / 2) / window.innerHeight
      stage.style.setProperty('--look-x', x.toFixed(3))
      stage.style.setProperty('--look-y', y.toFixed(3))
    }
    const lookAhead = () => {
      stage.style.removeProperty('--look-x')
      stage.style.removeProperty('--look-y')
    }

    window.addEventListener('pointermove', look, { passive: true })
    document.documentElement.addEventListener('pointerleave', lookAhead)
    return () => {
      window.removeEventListener('pointermove', look)
      document.documentElement.removeEventListener('pointerleave', lookAhead)
    }
  }, [stageRef])

  return (
    <div
      ref={stageRef}
      aria-hidden='true'
      data-still={still ? '' : undefined}
      className={cn('bear-orbit pointer-events-none relative', props.className)}
    >
      <canvas ref={backdropRef} className='absolute inset-0 size-full' />
      {!props.empty && (
        <div className='bear-orbit-disc'>
          <canvas ref={discRef} className='block size-full' />
        </div>
      )}
      {!props.empty && (
        <div className='bear-orbit-bear'>
          <picture>
            <source srcSet='/brand/bear.avif' type='image/avif' />
            <img
              src='/brand/bear-mark.svg'
              alt=''
              className='block size-full'
            />
          </picture>
        </div>
      )}
    </div>
  )
}
