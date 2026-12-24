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

import {
  createParticles,
  PARTICLE_COLORS,
  placeParticle,
  type Particle,
  type ParticleVariant,
} from '@/lib/particles'
import { cn } from '@/lib/utils'

const PARTICLE_COUNT: Record<ParticleVariant, number> = {
  ambient: 60,
  cluster: 140,
}

function drawFrame(
  context: CanvasRenderingContext2D,
  particles: Particle[],
  seconds: number,
  width: number,
  height: number
) {
  context.clearRect(0, 0, width, height)
  context.lineWidth = 1
  for (const particle of particles) {
    const drawn = placeParticle(particle, seconds, width, height)
    context.globalAlpha = drawn.alpha
    context.strokeStyle = PARTICLE_COLORS[drawn.color]
    context.beginPath()
    for (let corner = 0; corner < 3; corner += 1) {
      const angle = drawn.rotation + (corner * Math.PI * 2) / 3
      const x = drawn.x + Math.cos(angle) * drawn.size
      const y = drawn.y + Math.sin(angle) * drawn.size
      if (corner === 0) context.moveTo(x, y)
      else context.lineTo(x, y)
    }
    context.closePath()
    context.stroke()
  }
}

type ParticleFieldProps = {
  variant: ParticleVariant
  /** Draw one frame only. Reduced motion does so as well. */
  still?: boolean
  className?: string
}

/**
 * Decorative particles on a canvas that fills its parent. The animation stops
 * while the canvas is out of view or the page is hidden.
 */
export function ParticleField(props: ParticleFieldProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let particles: Particle[] = []
    let width = 0
    let height = 0
    let frame = 0
    let visible = false
    // Elapsed drawing time, so the scene resumes where it stopped.
    let elapsed = 0
    let last = 0

    const tick = (now: number) => {
      elapsed += Math.min(now - last, 100)
      last = now
      drawFrame(context, particles, elapsed / 1000, width, height)
      frame = requestAnimationFrame(tick)
    }

    const update = () => {
      cancelAnimationFrame(frame)
      if (width === 0 || height === 0) return
      drawFrame(context, particles, elapsed / 1000, width, height)
      if (props.still || reducedMotion.matches || !visible || document.hidden) {
        return
      }
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
      const count = PARTICLE_COUNT[props.variant]
      const small = window.innerWidth < 768
      const wanted = small ? Math.round(count / 3) : count
      if (particles.length !== wanted) {
        particles = createParticles(props.variant, wanted)
      }
      update()
    }

    const resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
    const viewObserver = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      update()
    })
    viewObserver.observe(canvas)
    document.addEventListener('visibilitychange', update)
    reducedMotion.addEventListener('change', update)

    return () => {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      viewObserver.disconnect()
      document.removeEventListener('visibilitychange', update)
      reducedMotion.removeEventListener('change', update)
    }
  }, [props.still, props.variant])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden='true'
      className={cn('pointer-events-none block size-full', props.className)}
    />
  )
}
