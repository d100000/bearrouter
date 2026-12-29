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
import { ORBIT_DUST } from '@/lib/orbit-dust'

import {
  ParticleRenderer,
  fitPixelRatio,
  type ParticleFrame,
} from '../lib/particle-renderer'
import { MAX_ROUTES, ROUTE_POINTS } from '../lib/particle-shaders'
import {
  createFigure,
  createParticleTargets,
  dustBear,
  getForms,
  getRestingScroll,
} from '../lib/particle-targets'
import { PointerTrail, TRAIL_LENGTH } from '../lib/pointer-trail'
import { createQuietMap, readTextBoxes } from '../lib/quiet-map'

const PARTICLE_COUNT = 5000
const SMALL_SCREEN_COUNT = 3000
/** Sharper than this costs a lot and shows little on moving lines. */
const MAX_PIXEL_RATIO = 1.25
/** The swarm starts to gather this long after the page opens, behind the first
 * line of the slogan, and takes this long. */
const ENTRANCE_DELAY_SECONDS = 0.2
const ENTRANCE_SECONDS = 1.3
/** Frames slower than this, for a while, lower the drawing quality. */
const SLOW_FRAME_SECONDS = 1 / 32
const SLOW_FRAME_LIMIT = 45
/** Screens faster than 60 Hz skip frames: twice the work shows nothing new. */
const MIN_FRAME_MS = 14
/** A formation that nobody touches only sways: half the frames will do. The
 * blocks have settled and the bear has turned well within this time. */
const CALM_FRAME_MS = 30
const CALM_AFTER_MS = 1500

/** Middle of the bear down its stage, and half its width, in stage heights. */
const BEAR_LEVEL = 0.44
const BEAR_SIZE = 0.37

type PlaceRef = RefObject<HTMLElement | null>

type ParticleSceneProps = {
  /** The stages of the first and the last bear on the page. */
  openingRef: PlaceRef
  closingRef: PlaceRef
  /** The map whose `data-route` paths the blocks follow. */
  routesRef: PlaceRef
  /** The element whose text the blocks write. */
  figureRef: PlaceRef
  /** Called when the browser cannot draw the blocks. */
  onUnsupported: () => void
}

/** A place for a formation, in pixels from the top left of the page. */
type Box = { x: number; y: number; size: number }

function measureBox(element: HTMLElement | null) {
  const rect = element?.getBoundingClientRect()
  if (!rect || rect.width === 0) return null
  return {
    x: rect.left + rect.width / 2,
    top: rect.top + window.scrollY,
    width: rect.width,
    height: rect.height,
  }
}

function measureBear(stage: HTMLElement | null): Box | null {
  const box = measureBox(stage)
  return (
    box && {
      x: box.x,
      y: box.top + box.height * BEAR_LEVEL,
      size: box.height * BEAR_SIZE,
    }
  )
}

/** The largest size at which a figure fits its element. */
function measureFigure(
  element: HTMLElement | null,
  aspect: number
): Box | null {
  const box = measureBox(element)
  if (!box || aspect === 0) return null
  return {
    x: box.x,
    y: box.top + box.height / 2,
    size: Math.min(box.width, box.height * aspect) / 2,
  }
}

/** Points along every visible route, in pixels of the page. */
type Routes = { y: number; points: DOMPoint[] }

function measureRoutes(map: HTMLElement | null): Routes | null {
  const paths = [
    ...(map?.querySelectorAll<SVGPathElement>('path[data-route]') ?? []),
  ].filter((path) => path.getBoundingClientRect().width > 0)
  if (paths.length === 0) return null
  const points = paths.slice(0, MAX_ROUTES).flatMap((path) => {
    const toScreen = path.getScreenCTM() ?? undefined
    const step = path.getTotalLength() / (ROUTE_POINTS - 1)
    return Array.from({ length: ROUTE_POINTS }, (_, index) => {
      const point = path
        .getPointAtLength(index * step)
        .matrixTransform(toScreen)
      return new DOMPoint(point.x, point.y + window.scrollY)
    })
  })
  const heights = points.map((point) => point.y)
  return { y: (Math.min(...heights) + Math.max(...heights)) / 2, points }
}

/** Place of a box in the units of the drawing: half screen heights. */
function placeBox(box: Box | null, width: number, height: number) {
  if (!box) return { x: 0, y: 0, size: 0 }
  const half = height / 2
  return {
    x: (box.x - width / 2) / half,
    y: (half - box.y + window.scrollY) / half,
    size: box.size / half,
  }
}

/**
 * The blocks behind the home page. Each part of the slogan has its formation:
 * they gather to the brand's bear, burst over the screen, run along the routes
 * to the models, burst again, write what a plan saves, and are the bear once
 * more at the end. The pointer turns the bear and leaves a wake in
 * it. A burst is a background: its blocks are few and faint, and they stay
 * away from the text of the page around the scene. A holiday theme dusts the
 * bear with its colours.
 */
export function ParticleScene(props: ParticleSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { openingRef, routesRef, figureRef, closingRef, onUnsupported } = props
  const holiday = useHolidayScene()
  const dust = holiday.theme && holiday.dust ? ORBIT_DUST[holiday.theme] : null

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const small = window.innerWidth < 768
    let count = small ? SMALL_SCREEN_COUNT : PARTICLE_COUNT
    const targets = createParticleTargets(count)
    const renderer = ParticleRenderer.create(
      canvas,
      dust ? dustBear(targets, dust) : targets
    )
    if (!renderer) {
      onUnsupported()
      return
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const trail = new PointerTrail()
    const frame: ParticleFrame = {
      seconds: 0,
      scroll: 0,
      bear: { x: 0, y: 0, size: 0, form: 0 },
      figure: { x: 0, y: 0, size: 0, form: 0 },
      route: 0,
      routes: new Float32Array(0),
      yaw: 0,
      pitch: 0,
      still: false,
      trailCount: 0,
      trail: new Float32Array(TRAIL_LENGTH * 3),
      trailSpeed: new Float32Array(TRAIL_LENGTH * 2),
    }
    const pointer = { x: 0, y: 0, turnX: 0, turnY: 0, time: 0 }
    let width = 0
    let height = 0
    let sharpest = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    let request = 0
    let last = 0
    let slowFrames = 0
    let openingBox: Box | null = null
    let routes: Routes | null = null
    let figureBox: Box | null = null
    let figureText = ''
    let figureAspect = 0
    let touched = 0
    let closingBox: Box | null = null

    // The text changes with the language, the plans and the loaded fonts.
    const writeFigure = () => {
      const element = figureRef.current
      const text = element?.textContent ?? ''
      if (!element || text === figureText) return
      figureText = text
      const family = getComputedStyle(element).fontFamily
      const figure = createFigure(text, family, targets.count)
      figureAspect = figure?.aspect ?? 0
      if (figure) renderer.setFigure(figure.places)
    }

    // Boxes are measured when the layout changes, not on every frame.
    const measure = () => {
      writeFigure()
      // The page is the element that the scene lies behind.
      const page = canvas.parentElement?.parentElement
      renderer.setQuiet(
        page && width > 0
          ? createQuietMap(
              readTextBoxes(page, figureRef.current),
              width,
              document.documentElement.scrollHeight
            )
          : null
      )
      openingBox = measureBear(openingRef.current)
      routes = measureRoutes(routesRef.current)
      figureBox = measureFigure(figureRef.current, figureAspect)
      closingBox = measureBear(closingRef.current)
    }

    const readForms = () => {
      const stops = [openingBox, routes, figureBox, closingBox].map(
        (place) => place && getRestingScroll(place.y, height)
      )
      // The last bear stays whole to the end of the page.
      const last = stops[3]
      if (last !== null) stops[3] = Math.max(last, window.scrollY)
      return getForms(stops, window.scrollY, height)
    }

    const placeFormations = (follow: number) => {
      const [opening, route, figure, closing] = readForms()
      const entrance = frame.still
        ? 1
        : Math.min(
            1,
            Math.max(0, frame.seconds - ENTRANCE_DELAY_SECONDS) /
              ENTRANCE_SECONDS
          )
      const near = (from: number, to: number) => from + (to - from) * follow
      // One bear at a time: the page is long enough to move it unseen.
      const bearBox = closing > opening ? closingBox : openingBox
      frame.bear = {
        ...placeBox(bearBox, width, height),
        form: near(frame.bear.form, Math.max(opening, closing) * entrance),
      }
      frame.figure = {
        ...placeBox(figureBox, width, height),
        form: near(frame.figure.form, figure * entrance),
      }
      frame.route = near(frame.route, route * entrance)
      frame.scroll = window.scrollY / height

      const half = height / 2
      const points = routes?.points ?? []
      if (frame.routes.length !== points.length * 2) {
        frame.routes = new Float32Array(points.length * 2)
      }
      for (const [index, point] of points.entries()) {
        frame.routes[index * 2] = (point.x - width / 2) / half
        frame.routes[index * 2 + 1] = (half - point.y + window.scrollY) / half
      }
    }

    const drawStill = () => {
      frame.still = true
      frame.yaw = 0
      frame.pitch = 0
      frame.trailCount = 0
      placeFormations(1)
      renderer.draw(frame, count)
    }

    const tick = (now: number) => {
      request = requestAnimationFrame(tick)
      const calm = now - touched > CALM_AFTER_MS && frame.route < 0.01
      if (now - last < (calm ? CALM_FRAME_MS : MIN_FRAME_MS)) return
      const elapsed = Math.min((now - last) / 1000, 0.1)
      last = now
      frame.seconds += elapsed
      placeFormations(1 - Math.exp(-elapsed * 5))

      const ease = 1 - Math.exp(-elapsed * 2.6)
      pointer.turnX += (pointer.x - pointer.turnX) * ease
      pointer.turnY += (pointer.y - pointer.turnY) * ease
      // The bear looks towards the pointer.
      frame.yaw = 0.2 * Math.sin(frame.seconds * 0.4) - pointer.turnX * 0.5
      frame.pitch = 0.05 * Math.sin(frame.seconds * 0.31) - pointer.turnY * 0.3
      trail.advance(elapsed)
      frame.trailCount = trail.write(frame.trail, frame.trailSpeed)
      renderer.draw(frame, count)

      // A machine that cannot keep up gets fewer pixels, then fewer particles.
      slowFrames = !calm && elapsed > SLOW_FRAME_SECONDS ? slowFrames + 1 : 0
      if (slowFrames > SLOW_FRAME_LIMIT) {
        slowFrames = 0
        if (sharpest > 1) {
          sharpest = 1
          renderer.resize(width, height, fitPixelRatio(width, height, 1))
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
      touched = last
      request = requestAnimationFrame(tick)
    }

    const resize = () => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      if (width === 0 || height === 0) return
      renderer.resize(width, height, fitPixelRatio(width, height, sharpest))
      measure()
      update()
    }

    const handleScroll = () => {
      touched = performance.now()
      if (reducedMotion.matches) drawStill()
    }

    const handleLayout = () => {
      measure()
      handleScroll()
    }

    const handlePointerMove = (event: PointerEvent) => {
      if (height === 0 || reducedMotion.matches) return
      touched = performance.now()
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
      onUnsupported()
    }

    // Letters drawn before their font arrived have the wrong shape.
    let open = true
    void document.fonts?.ready.then(() => {
      if (!open) return
      figureText = ''
      handleLayout()
    })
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
      open = false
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
  }, [openingRef, routesRef, figureRef, closingRef, onUnsupported, dust])

  return (
    <div
      aria-hidden='true'
      className='pointer-events-none fixed inset-0 -z-10 h-lvh'
    >
      <canvas ref={canvasRef} className='block size-full' />
    </div>
  )
}
