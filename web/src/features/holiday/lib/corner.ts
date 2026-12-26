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
import { createRandom } from '@/lib/particles'

import {
  drawBurst,
  drawFrost,
  drawHalo,
  drawLattice,
  drawWaves,
  drawWeb,
} from './corner-lines'
import {
  drawHearts,
  drawPlum,
  drawRangoli,
  drawVine,
  drawWheat,
} from './corner-plants'
import { fitCanvas, pick } from './drawing'
import type { CornerName, HolidayTheme } from './themes'

export type CornerBox = {
  width: number
  height: number
  /** Of its round corners, at most 28. */
  radius: number
  /** Seeded, so the drawing is the same after every resize. */
  random: () => number
  theme: HolidayTheme
}

export type CornerArt = (
  context: CanvasRenderingContext2D,
  box: CornerBox
) => void

const ART: Record<CornerName, CornerArt> = {
  frost: drawFrost,
  burst: drawBurst,
  plum: drawPlum,
  hearts: drawHearts,
  lattice: drawLattice,
  vine: drawVine,
  halo: drawHalo,
  web: drawWeb,
  rangoli: drawRangoli,
  wheat: drawWheat,
  waves: drawWaves,
}

const MAX_RADIUS = 28

/** The drawing inside the upper right corner of a box. It does not move. */
export class Corner {
  private key = ''

  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly element: HTMLElement,
    private readonly theme: HolidayTheme
  ) {}

  /** Draws again when the box changed its size. */
  place() {
    const width = this.element.clientWidth
    const height = this.element.clientHeight
    const key = `${width}x${height}`
    if (width === 0 || height === 0 || key === this.key) return
    this.key = key
    const context = fitCanvas(this.canvas, width, height)
    if (!context) return
    const style = getComputedStyle(this.element).borderTopLeftRadius
    const box: CornerBox = {
      width,
      height,
      radius: Math.min(Number.parseFloat(style) || 18, MAX_RADIUS),
      random: createRandom(4711),
      theme: this.theme,
    }
    context.beginPath()
    context.roundRect(0, 0, width, height, Math.max(0, box.radius - 1))
    context.clip()
    const small = Math.min(width * 0.22, 130)
    drawHaze(context, box, width, 0, Math.min(width * 0.55, 340), 0.3)
    drawHaze(context, box, 0, height, small, 0.16)
    const count = this.theme.corner === 'frost' ? 900 : 320
    drawDust(context, box, width, 0, Math.min(width * 0.5, 300), count)
    drawDust(context, box, 0, height, 110, 60)
    context.save()
    ART[this.theme.corner](context, box)
    context.restore()
    const reach = Math.min(width * 0.36, 230)
    drawRim(context, box, width - 10, 10, reach, 0.9)
    drawRim(context, box, 0, height, 110, 0.5)
  }
}

function drawHaze(
  context: CanvasRenderingContext2D,
  box: CornerBox,
  x: number,
  y: number,
  reach: number,
  alpha: number
) {
  const light = context.createRadialGradient(x, y, 0, x, y, reach)
  light.addColorStop(0, `rgba(${box.theme.haze},${alpha})`)
  light.addColorStop(1, `rgba(${box.theme.haze},0)`)
  context.fillStyle = light
  context.fillRect(0, 0, box.width, box.height)
}

/** Fine dust that thins out away from a corner. */
function drawDust(
  context: CanvasRenderingContext2D,
  box: CornerBox,
  x: number,
  y: number,
  reach: number,
  count: number
) {
  const { random } = box
  const inwardsX = x > box.width / 2 ? -1 : 1
  const inwardsY = y > box.height / 2 ? -1 : 1
  for (let i = 0; i < count; i += 1) {
    const far = random() ** 1.35 * reach
    const angle = (random() * Math.PI) / 2
    const size = random() < 0.85 ? 0.9 : 1.5
    context.globalAlpha = 0.03 + (0.2 + random() * 0.6) * (1 - far / reach)
    context.fillStyle = pick(box.theme.fall.specks, random())
    context.fillRect(
      x + inwardsX * Math.cos(angle) * far * 1.25,
      y + inwardsY * Math.sin(angle) * far * 0.8,
      size,
      size
    )
  }
}

/** The border lights up around a corner. */
function drawRim(
  context: CanvasRenderingContext2D,
  box: CornerBox,
  x: number,
  y: number,
  reach: number,
  alpha: number
) {
  const light = context.createRadialGradient(x, y, 0, x, y, reach)
  light.addColorStop(0, box.theme.ink)
  light.addColorStop(1, 'rgba(255,255,255,0)')
  context.globalAlpha = alpha
  context.strokeStyle = light
  context.lineWidth = 1.6
  context.beginPath()
  context.roundRect(
    0.5,
    0.5,
    box.width - 1,
    box.height - 1,
    Math.max(0, box.radius - 1.5)
  )
  context.stroke()
}
