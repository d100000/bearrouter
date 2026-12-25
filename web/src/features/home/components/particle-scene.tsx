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
import { useEffect, useRef, useState, type RefObject } from 'react'

import { ParticleField } from '@/components/particle-field'
import { useHolidayScene } from '@/features/holiday'

import { dustBrain } from '../lib/brain-dust'
import { ParticleRenderer, type ParticleFrame } from '../lib/particle-renderer'
import {
  createParticleTargets,
  getRestingScroll,
  getScreenOffset,
  getStage,
} from '../lib/particle-targets'
import { PointerTrail, TRAIL_LENGTH } from '../lib/pointer-trail'

const PARTICLE_COUNT = 8000
const SMALL_SCREEN_COUNT = 4200
/** Sharper than this costs a lot and shows little on moving lines. */
const MAX_PIXEL_RATIO = 1.25
/** The swarm comes together over this long after the page opens. */
const ENTRANCE_SECONDS = 2.6
/** Frames slower than this, for a while, lower the drawing quality. */
const SLOW_FRAME_SECONDS = 1 / 32
const SLOW_FRAME_LIMIT = 45
/** Screens faster than 60 Hz skip frames: twice the work shows nothing new. */
const MIN_FRAME_MS = 14

type FormationRef = RefObject<HTMLElement | null>

type ParticleSceneProps = {
  /** Empty boxes in the page where the formations appear. */
  brainRef: FormationRef
  bulbRef: FormationRef
  closingRef: FormationRef
}

/** A box on the page, in pixels from the top left corner of the page. */
type Box = { x: number; y: number; size: number }

function measureBox(element: HTMLElement | null): Box | null {
  const rect = element?.getBoundingClientRect()
  if (!rect || rect.width === 0) return null
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + window.scrollY + rect.height / 2,
    size: Math.min(rect.width, rect.height) / 2,
  }
}

/** Place of a box in the units of the drawing: half screen heights. */
function placeBox(box: Box | null, width: number, height: number) {
  if (!box) return { x: 0, y: 0, size: 0 }
  const half = height / 2
  return {
    x: (box.x - width / 2) / half,
    y: -getScreenOffset(box.y, window.scrollY, height) / half,
    size: (box.size / half) * 0.94,
  }
}

/**
 * The particles behind the home page: a brain next to the headline that flies
 * over and becomes a light bulb next to the first steps, then leaves the page
 * to its text and gathers again at the end. The pointer turns the formation
 * and leaves a wake in it. Nothing is drawn while no formation is near. A
 * holiday theme dusts the brain with its colours.
 */
export function ParticleScene(props: ParticleSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [unsupported, setUnsupported] = useState(false)
  const { brainRef, bulbRef, closingRef } = props
  const { theme, parts } = useHolidayScene()
  const dust = parts.includes('pile') ? theme : null

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const small = window.innerWidth < 768
    let count = small ? SMALL_SCREEN_COUNT : PARTICLE_COUNT
    const targets = createParticleTargets(count)
    const renderer = ParticleRenderer.create(
      canvas,
      dust ? dustBrain(targets, dust) : targets
    )
    if (!renderer) {
      setUnsupported(true)
      return
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const trail = new PointerTrail()
    const frame: ParticleFrame = {
      seconds: 0,
      scroll: 0,
      visible: 1,
      brain: { x: 0, y: 0, size: 0, form: 0 },
      bulb: { x: 0, y: 0, size: 0, form: 0 },
      yaw: 0,
      pitch: 0,
      still: false,
      trail: new Float32Array(TRAIL_LENGTH * 3),
      trailSpeed: new Float32Array(TRAIL_LENGTH * 2),
    }
    const pointer = { x: 0, y: 0, turnX: 0, turnY: 0, time: 0 }
    let width = 0
    let height = 0
    let ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    let request = 0
    let last = 0
    let slowFrames = 0
    let brainBox: Box | null = null
    let bulbBox: Box | null = null
    let closingBox: Box | null = null

    // Boxes are measured when the layout changes, not on every frame.
    const measure = () => {
      brainBox = measureBox(brainRef.current)
      bulbBox = measureBox(bulbRef.current)
      closingBox = measureBox(closingRef.current)
    }

    const readStage = () => {
      const rest = (box: Box | null) => box && getRestingScroll(box.y, height)
      return getStage(
        {
          opening: rest(brainBox) ?? 0,
          bulb: rest(bulbBox),
          closing: rest(closingBox),
        },
        window.scrollY,
        height
      )
    }

    const placeFormations = (follow: number) => {
      const stage = readStage()
      const entrance = frame.still
        ? 1
        : Math.min(1, frame.seconds / ENTRANCE_SECONDS)
      const near = (from: number, to: number) => from + (to - from) * follow
      frame.brain = {
        ...placeBox(stage.closing ? closingBox : brainBox, width, height),
        // Without motion the shapes cross-fade in place instead of flying over.
        form: near(
          frame.brain.form,
          stage.brain * entrance * (frame.still ? 1 - stage.bulb : 1)
        ),
      }
      frame.bulb = {
        ...placeBox(bulbBox, width, height),
        form: near(frame.bulb.form, stage.bulb * entrance),
      }
      frame.visible = near(frame.visible, stage.visible)
      frame.scroll = window.scrollY / height
    }

    const drawStill = () => {
      frame.still = true
      frame.yaw = 0
      frame.pitch = 0
      frame.trail.fill(0)
      placeFormations(1)
      renderer.draw(frame, count)
    }

    const tick = (now: number) => {
      request = requestAnimationFrame(tick)
      if (now - last < MIN_FRAME_MS) return
      const elapsed = Math.min((now - last) / 1000, 0.1)
      last = now
      frame.seconds += elapsed
      placeFormations(1 - Math.exp(-elapsed * 5))

      const ease = 1 - Math.exp(-elapsed * 2.6)
      pointer.turnX += (pointer.x - pointer.turnX) * ease
      pointer.turnY += (pointer.y - pointer.turnY) * ease
      frame.yaw = 0.34 * Math.sin(frame.seconds * 0.23) + pointer.turnX * 0.42
      frame.pitch = 0.05 * Math.sin(frame.seconds * 0.31) - pointer.turnY * 0.24
      trail.advance(elapsed)
      trail.write(frame.trail, frame.trailSpeed)
      renderer.draw(frame, count)

      // Only text is left on the screen: rest until the next scroll.
      if (frame.visible < 0.01 && readStage().visible === 0) {
        cancelAnimationFrame(request)
        request = 0
        return
      }

      // A machine that cannot keep up gets fewer pixels, then fewer particles.
      slowFrames = elapsed > SLOW_FRAME_SECONDS ? slowFrames + 1 : 0
      if (slowFrames > SLOW_FRAME_LIMIT) {
        slowFrames = 0
        if (ratio > 1) {
          ratio = 1
          renderer.resize(width, height, ratio)
        } else if (count > SMALL_SCREEN_COUNT / 2) {
          count = Math.round(count / 2)
        }
      }
    }

    const update = () => {
      cancelAnimationFrame(request)
      request = 0
      if (height === 0) return
      if (reducedMotion.matches) {
        drawStill()
        return
      }
      frame.still = false
      if (document.hidden) return
      last = performance.now()
      request = requestAnimationFrame(tick)
    }

    const resize = () => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      if (width === 0 || height === 0) return
      renderer.resize(width, height, ratio)
      measure()
      update()
    }

    const handleScroll = () => {
      if (reducedMotion.matches) drawStill()
      else if (request === 0 && readStage().visible > 0) update()
    }

    const handleLayout = () => {
      measure()
      handleScroll()
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (height === 0 || reducedMotion.matches) return
      pointer.x = (event.clientX / width) * 2 - 1
      pointer.y = 1 - (event.clientY / height) * 2
      const seconds = (event.timeStamp - pointer.time) / 1000
      pointer.time = event.timeStamp
      trail.move((pointer.x * width) / height, pointer.y, seconds)
    }

    const handlePointerLeave = () => {
      pointer.x = 0
      pointer.y = 0
      trail.leave()
    }

    const handleContextLost = () => {
      cancelAnimationFrame(request)
      setUnsupported(true)
    }

    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    // Plans and models arrive later and move what is below them.
    const layoutObserver = new ResizeObserver(handleLayout)
    layoutObserver.observe(document.body)
    window.addEventListener('scroll', handleScroll, { passive: true })
    window.addEventListener('pointermove', handlePointerMove, { passive: true })
    window.addEventListener('pointercancel', handlePointerLeave)
    document.documentElement.addEventListener(
      'pointerleave',
      handlePointerLeave
    )
    document.addEventListener('visibilitychange', update)
    reducedMotion.addEventListener('change', update)
    canvas.addEventListener('webglcontextlost', handleContextLost)

    return () => {
      cancelAnimationFrame(request)
      observer.disconnect()
      layoutObserver.disconnect()
      window.removeEventListener('scroll', handleScroll)
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointercancel', handlePointerLeave)
      document.documentElement.removeEventListener(
        'pointerleave',
        handlePointerLeave
      )
      document.removeEventListener('visibilitychange', update)
      reducedMotion.removeEventListener('change', update)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      renderer.dispose()
    }
  }, [brainRef, bulbRef, closingRef, dust])

  return (
    <div
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 -z-10 h-lvh'
    >
      {unsupported ? (
        <ParticleField variant='ambient' />
      ) : (
        <canvas ref={canvasRef} className='block size-full' />
      )}
    </div>
  )
}
