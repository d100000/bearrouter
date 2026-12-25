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
/** The small drawings the themes are made of, and helpers to draw them. */

export const TAU = Math.PI * 2

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value))
}

export function mix(from: number, to: number, part: number): number {
  return from + (to - from) * part
}

export function smoothstep(from: number, to: number, value: number): number {
  const t = clamp((value - from) / (to - from), 0, 1)
  return t * t * (3 - 2 * t)
}

/** An entry of a list for a roll from 0 to 1. */
export function pick<T>(list: readonly T[], roll: number): T {
  return list[Math.min(list.length - 1, Math.floor(roll * list.length))]
}

export type ShapeName =
  | 'bat'
  | 'dot'
  | 'egg'
  | 'glint'
  | 'heart'
  | 'leaf'
  | 'marigold'
  | 'osmanthus'
  | 'paper'
  | 'petal'
  | 'plum'
  | 'star'

type Point = [x: number, y: number]

const LEAF_HALF: Point[] = [
  [0, -11.5],
  [2.3, -7],
  [4.7, -8.2],
  [4, -3.4],
  [6.6, -5.4],
  [7.3, -3.8],
  [10.8, -4.4],
  [9.4, -0.8],
  [11, 0.6],
  [5.7, 4.6],
  [6.3, 6.6],
  [0.7, 5.8],
  [0.7, 11.5],
]

function petals(count: number, distance: number, radius: number): Path2D {
  const path = new Path2D()
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * TAU - Math.PI / 2
    const x = Math.cos(angle) * distance
    const y = Math.sin(angle) * distance
    path.moveTo(x + radius, y)
    path.arc(x, y, radius, 0, TAU)
  }
  return path
}

function polygon(points: Point[]): Path2D {
  const path = new Path2D()
  for (const [x, y] of points) path.lineTo(x, y)
  path.closePath()
  return path
}

function star(): Path2D {
  return polygon(
    Array.from({ length: 10 }, (_, i): Point => {
      const radius = i % 2 ? 4.8 : 11.5
      const angle = (i / 10) * TAU - Math.PI / 2
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    })
  )
}

/** Outlines in a box from -12 to 12. */
const OUTLINES: Record<ShapeName, () => Path2D> = {
  bat: () =>
    new Path2D(
      'M0 -2.4L-1.9 -5.6L-2.5 -2.2C-5 -6.2 -9 -6.2 -12 -4.4C-10 -2 -10.4 1 -10.6 3.4C-8.2 1.4 -6.4 2 -5.6 4.6C-4 2.6 -1.8 3.2 0 6.2C1.8 3.2 4 2.6 5.6 4.6C6.4 2 8.2 1.4 10.6 3.4C10.4 1 10 -2 12 -4.4C9 -6.2 5 -6.2 2.5 -2.2L1.9 -5.6Z'
    ),
  dot: () => petals(1, 0, 8),
  egg: () =>
    new Path2D(
      'M0 -11.5C5.6 -11.5 8.8 -1.6 8.8 3C8.8 8 5 11 0 11C-5 11 -8.8 8 -8.8 3C-8.8 -1.6 -5.6 -11.5 0 -11.5Z'
    ),
  glint: () =>
    new Path2D(
      'M0 -11.5C.9 -2.6 2.6 -.9 11.5 0C2.6 .9 .9 2.6 0 11.5C-.9 2.6 -2.6 .9 -11.5 0C-2.6 -.9 -.9 -2.6 0 -11.5Z'
    ),
  heart: () =>
    new Path2D(
      'M0 10C-15 0 -9.5 -11 -4.6 -9.6C-1.8 -8.8 0 -5.4 0 -5.4C0 -5.4 1.8 -8.8 4.6 -9.6C9.5 -11 15 0 0 10Z'
    ),
  leaf: () =>
    polygon([
      ...LEAF_HALF,
      ...LEAF_HALF.slice(1)
        .reverse()
        .map(([x, y]): Point => [-x, y]),
    ]),
  marigold: () => petals(9, 6.6, 3.8),
  osmanthus: () => petals(4, 5.6, 5.4),
  paper: () =>
    polygon([
      [-8, -4.5],
      [8, -4.5],
      [8, 4.5],
      [-8, 4.5],
    ]),
  petal: () =>
    new Path2D('M0 10.5C-8.5 5 -8.5 -5 -3 -10L0 -7L3 -10C8.5 -5 8.5 5 0 10.5Z'),
  plum: () => petals(5, 6, 5),
  star,
}

const outlines = new Map<ShapeName, Path2D>()

function getOutline(name: ShapeName): Path2D {
  let outline = outlines.get(name)
  if (!outline) {
    outline = OUTLINES[name]()
    outlines.set(name, outline)
  }
  return outline
}

/** The heart of a blossom. */
const CORES: Partial<Record<ShapeName, { color: string; radius: number }>> = {
  marigold: { color: '#ffe08a', radius: 3 },
  osmanthus: { color: '#fff2c4', radius: 3 },
  plum: { color: '#ffd36b', radius: 2.6 },
}

const LEAF_VEINS: Point[] = [
  [0, -8],
  [7, -2.6],
  [-7, -2.6],
  [5, 3.4],
  [-5, 3.4],
]

function drawDetails(
  context: CanvasRenderingContext2D,
  name: ShapeName,
  outline: Path2D
) {
  const core = CORES[name]
  if (core) {
    context.fillStyle = core.color
    context.beginPath()
    context.arc(0, 0, core.radius, 0, TAU)
    context.fill()
    return
  }
  context.lineWidth = 1
  if (name === 'leaf') {
    context.strokeStyle = 'rgba(60,20,0,.45)'
    context.beginPath()
    for (const [x, y] of LEAF_VEINS) {
      context.moveTo(0, 8)
      context.lineTo(x, y)
    }
    context.stroke()
  } else if (name === 'petal') {
    context.strokeStyle = 'rgba(255,255,255,.28)'
    context.beginPath()
    context.moveTo(0, 8)
    context.lineTo(0, -5)
    context.stroke()
  } else if (name === 'egg') {
    context.clip(outline)
    context.fillStyle = 'rgba(255,255,255,.75)'
    context.fillRect(-12, -3.4, 24, 2.4)
    context.fillRect(-12, 2.6, 24, 2.4)
  }
}

/** One drawing around the origin, filled or as an outline. */
export function drawShape(
  context: CanvasRenderingContext2D,
  name: ShapeName,
  size: number,
  color: string,
  outlined = false
) {
  const outline = getOutline(name)
  const unit = size / 12
  context.save()
  context.scale(unit, unit)
  if (outlined) {
    context.strokeStyle = color
    context.lineWidth = 1.15 / unit
    context.lineJoin = 'round'
    context.stroke(outline)
  } else {
    context.fillStyle = color
    context.fill(outline)
    drawDetails(context, name, outline)
  }
  context.restore()
}

const DISC_SIZE = 48
const discs = new Map<string, HTMLCanvasElement>()

/** A round flake with a soft rim, kept as an image: thousands are drawn. */
export function getSoftDisc(color: string): HTMLCanvasElement {
  let disc = discs.get(color)
  if (disc) return disc
  disc = document.createElement('canvas')
  disc.width = DISC_SIZE
  disc.height = DISC_SIZE
  const context = disc.getContext('2d')
  if (context) {
    const middle = DISC_SIZE / 2
    const light = context.createRadialGradient(
      middle,
      middle,
      0,
      middle,
      middle,
      middle
    )
    light.addColorStop(0, color)
    light.addColorStop(0.35, color)
    light.addColorStop(1, `${color}00`)
    context.fillStyle = light
    context.fillRect(0, 0, DISC_SIZE, DISC_SIZE)
  }
  discs.set(color, disc)
  return disc
}

/** Sets the size of a canvas in CSS pixels and returns its context. */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number
): CanvasRenderingContext2D | null {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.max(1, Math.round(width * ratio))
  canvas.height = Math.max(1, Math.round(height * ratio))
  const context = canvas.getContext('2d')
  context?.setTransform(ratio, 0, 0, ratio, 0, 0)
  return context
}
