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
import type { HolidayAmount, HolidayThemeId } from '../types'
import { Corner } from './corner'
import { Fall, type FallingPiece, type LoosePiece } from './fall'
import { Pile } from './pile'
import type { HolidayTarget, HolidayTargets } from './targets'
import { HOLIDAY_THEMES, type HolidayTheme } from './themes'

const AMOUNTS: Record<HolidayAmount, number> = {
  few: 0.5,
  normal: 1,
  many: 1.9,
}
/**
 * The decoration is drawn 30 times a second. A layer as large as the window
 * costs the same every time it is touched, whatever is on it, and nothing
 * here moves fast enough to need more.
 */
const MIN_FRAME_MS = 30
const MAX_STEP_SECONDS = 0.05
/** Frames slower than this, for a while, lower the number of pieces. */
const SLOW_FRAME_MS = 1000 / 24
const SLOW_FRAME_LIMIT = 45
/** Without motion the page is only looked at for changes. */
const STILL_INTERVAL_MS = 500
/** What lies there when a page opens, and in the still picture. */
const FIRST_SHARE = 0.45
const STILL_SHARE = 0.7
/** Pointer speeds, in pixels a second, that make wind and clear an edge. */
const WIND_SPEED = 260
const SWEEP_SPEED = 60

export type StageOptions = {
  theme: HolidayThemeId
  amount: HolidayAmount
  falling: boolean
  targets: HolidayTargets
}

/**
 * Runs one page's decoration: what falls on the given canvas lands on the
 * targets, and the pointer blows and sweeps it away. It only reads the page
 * and draws on its own canvases.
 */
export class HolidayStage {
  private readonly theme: HolidayTheme
  private readonly fall: Fall
  private readonly piles = new Map<HolidayTarget, Pile>()
  private readonly corners = new Map<HolidayTarget, Corner>()
  private readonly stillness = window.matchMedia(
    '(prefers-reduced-motion: reduce)'
  )
  private readonly listening = new AbortController()
  private readonly unsubscribe: () => void
  private readonly pointer = { x: 0, y: 0, time: 0 }
  private layer: DOMRect
  private request = 0
  private timer = 0
  private last = 0
  private slowFrames = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: StageOptions
  ) {
    this.theme = HOLIDAY_THEMES[options.theme]
    this.fall = new Fall(
      canvas,
      this.theme,
      options.falling ? AMOUNTS[options.amount] : 0
    )
    this.layer = canvas.getBoundingClientRect()
    this.unsubscribe = options.targets.subscribe(this.readTargets)
    this.readTargets()

    const { signal } = this.listening
    window.addEventListener('pointermove', this.handlePointerMove, {
      passive: true,
      signal,
    })
    document.addEventListener('click', this.handleClick, { signal })
    document.addEventListener('visibilitychange', this.start, { signal })
    this.stillness.addEventListener('change', this.start, { signal })
    void document.fonts?.ready.then(() => {
      for (const pile of this.piles.values()) pile.forget()
    })
    this.start()
  }

  dispose() {
    this.stop()
    this.listening.abort()
    this.unsubscribe()
    const { canvas } = this
    for (const item of [{ canvas }, ...this.options.targets.list()]) {
      delete item.canvas.dataset.shown
    }
  }

  private readonly readTargets = () => {
    const targets = this.options.targets.list()
    for (const target of this.piles.keys()) {
      if (!targets.includes(target)) this.piles.delete(target)
    }
    for (const target of this.corners.keys()) {
      if (!targets.includes(target)) this.corners.delete(target)
    }
    for (const target of targets) {
      const { canvas, kind } = target
      const element = canvas.parentElement
      if (!element || this.piles.has(target) || this.corners.has(target)) {
        continue
      }
      if (kind === 'corner') {
        this.corners.set(target, new Corner(canvas, element, this.theme))
      } else {
        this.piles.set(target, new Pile(canvas, element, kind, this.theme))
      }
    }
  }

  private stop() {
    cancelAnimationFrame(this.request)
    window.clearInterval(this.timer)
  }

  private readonly start = () => {
    this.stop()
    if (document.hidden) return
    if (this.stillness.matches) {
      this.timer = window.setInterval(this.drawStill, STILL_INTERVAL_MS)
      this.drawStill()
      return
    }
    this.last = performance.now()
    this.request = requestAnimationFrame(this.tick)
  }

  private readonly drawStill = () => {
    this.place(STILL_SHARE)
    for (const pile of this.piles.values()) pile.draw(0)
    this.show()
  }

  private readonly tick = (now: number) => {
    this.request = requestAnimationFrame(this.tick)
    const elapsed = now - this.last
    if (elapsed < MIN_FRAME_MS) return
    this.last = now
    const seconds = Math.min(elapsed / 1000, MAX_STEP_SECONDS)
    this.place(FIRST_SHARE)
    this.fall.resize(this.layer.width, this.layer.height)
    this.fall.step(seconds, this.land)
    // What rises or only twinkles never lands, so it gathers by itself.
    const alone = !this.options.falling || this.theme.fall.speed < 12
    for (const pile of this.piles.values()) {
      pile.settle(seconds, alone ? 0.009 : 0.0015)
      pile.draw(now / 1000)
    }
    this.fall.draw()
    this.show()

    this.slowFrames = elapsed > SLOW_FRAME_MS ? this.slowFrames + 1 : 0
    if (this.slowFrames > SLOW_FRAME_LIMIT) {
      this.slowFrames = 0
      this.fall.thin()
    }
  }

  private place(share: number) {
    this.layer = this.canvas.getBoundingClientRect()
    for (const pile of this.piles.values()) pile.place(this.layer, share)
    for (const corner of this.corners.values()) corner.place()
  }

  /** Lets the style sheet fade the canvases in once they have a picture. */
  private show() {
    this.canvas.dataset.shown = ''
    for (const target of this.piles.keys()) target.canvas.dataset.shown = ''
    for (const target of this.corners.keys()) target.canvas.dataset.shown = ''
  }

  private readonly land = (piece: FallingPiece, before: number) => {
    for (const pile of this.piles.values()) {
      if (pile.catches(piece, before)) return true
    }
    return false
  }

  private readonly drop = (piece: LoosePiece) => this.fall.drop(piece)

  private readonly handlePointerMove = (event: PointerEvent) => {
    const { pointer } = this
    const seconds = Math.max(0.004, (event.timeStamp - pointer.time) / 1000)
    // After a pause the way says nothing about the speed.
    const pace = seconds > 0.2 ? 0 : 1 / seconds
    const speedX = (event.clientX - pointer.x) * pace
    const speedY = (event.clientY - pointer.y) * pace
    pointer.x = event.clientX
    pointer.y = event.clientY
    pointer.time = event.timeStamp
    if (this.stillness.matches) return
    if (Math.abs(speedX) > WIND_SPEED) this.fall.blow(speedX * 0.2)
    if (Math.hypot(speedX, speedY) <= SWEEP_SPEED) return
    const x = event.clientX - this.layer.left
    const y = event.clientY - this.layer.top
    for (const pile of this.piles.values()) {
      pile.sweep({ x, y, speedX, speedY }, this.drop)
    }
  }

  /** A pressed button shakes off what lies on it. */
  private readonly handleClick = (event: MouseEvent) => {
    if (this.stillness.matches || !(event.target instanceof Node)) return
    for (const pile of this.piles.values()) {
      if (pile.kind === 'pill' && pile.element.contains(event.target)) {
        pile.shake(this.drop)
      }
    }
  }
}
