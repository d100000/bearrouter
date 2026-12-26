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

import { drawShape, pick, TAU } from './drawing'
import type { PileKind } from './ledges'
import type { PileLedge } from './pile'
import type { HolidayTheme } from './themes'

type Pile = HolidayTheme['pile']

function fillSnow(
  context: CanvasRenderingContext2D,
  ledge: PileLedge,
  color: string,
  getHeight: (depth: number) => number
) {
  context.fillStyle = color
  context.beginPath()
  context.moveTo(0, ledge.ys[0] + 0.5)
  for (const [i, y] of ledge.ys.entries()) {
    context.lineTo(i, y - getHeight(ledge.depth[i]))
  }
  for (let i = ledge.ys.length - 1; i >= 0; i -= 1) {
    context.lineTo(i, ledge.ys[i] + 0.5)
  }
  context.fill()
}

/** Snow on letters is a shade darker, so that the white strokes stand out. */
export function drawSnow(
  context: CanvasRenderingContext2D,
  ledge: PileLedge,
  kind: PileKind
) {
  if (kind === 'text') {
    fillSnow(context, ledge, '#cfe0f7', (depth) => depth)
    return
  }
  fillSnow(context, ledge, '#eaf1fb', (depth) => depth)
  fillSnow(context, ledge, '#bccde4', (depth) =>
    Math.min(depth, depth * 0.3 + 0.4)
  )
}

/** Petals, leaves or confetti, each lying as it came down. */
export function drawPieces(
  context: CanvasRenderingContext2D,
  ledge: PileLedge
) {
  for (const piece of ledge.pieces) {
    context.save()
    context.translate(piece.x, ledge.ys[piece.x] - piece.lift)
    context.rotate(piece.turn)
    context.scale(1, piece.flat)
    drawShape(context, piece.shape, piece.size, piece.color)
    context.restore()
  }
}

const BLADE_GAP = 3.4

/**
 * Grass with blossoms and here and there what the theme hides in it: an egg,
 * a clover leaf, or nothing.
 */
export function drawGrass(
  context: CanvasRenderingContext2D,
  ledge: PileLedge,
  kind: PileKind,
  pile: Pile
) {
  // The same blades on every frame: only their height changes.
  const random = createRandom(ledge.seed * 97 + 11)
  const small = kind === 'text'
  const tall = { text: 7, pill: 10, box: 17, line: 17 }[kind]
  const count = ledge.ys.length
  const hidden = pile.shapes.at(0)
  let sinceEgg = 60
  for (let x = 1; x < count; x += BLADE_GAP) {
    const i = Math.floor(x)
    const share = ledge.most[i] ? ledge.depth[i] / ledge.most[i] : 0
    const height = tall * ledge.shape[i] * share * (0.55 + 0.7 * random())
    const lean = (random() - 0.5) * height * 0.8
    const green = pick(
      ['#1f9c7f', '#1f9c7f', '#35c9a5', '#35c9a5', '#8fe3c6'],
      random()
    )
    const y = ledge.ys[i] + 0.5
    if (height > 1) {
      context.strokeStyle = green
      context.lineWidth = small ? 1.1 : 1.6
      context.lineCap = 'round'
      context.beginPath()
      context.moveTo(x, y)
      context.quadraticCurveTo(x, y - height * 0.6, x + lean, y - height)
      context.stroke()
    }
    const roll = random()
    const color = pick(pile.colors, random())
    sinceEgg += BLADE_GAP
    const roomForEgg =
      (kind === 'box' || kind === 'line') && i > 14 && i < count - 14
    context.save()
    if (hidden && roomForEgg && share > 0.35 && sinceEgg > 74 && roll < 0.12) {
      sinceEgg = 0
      const size = 6.5 * Math.min(1, share + 0.2)
      context.translate(x, y - size * 0.8)
      context.rotate(0.18)
      drawShape(context, hidden, size, color)
    } else if (share > 0.3 && roll > (small ? 0.965 : 0.9)) {
      context.translate(x + lean, y - height)
      drawShape(context, 'osmanthus', small ? 1.9 : 3.2, color)
    }
    context.restore()
  }
}

/** Oil lamps between the blossoms, more of them the more has gathered. */
export function drawLamps(
  context: CanvasRenderingContext2D,
  ledge: PileLedge,
  kind: PileKind,
  time: number
) {
  const length = ledge.ys.length
  const share = Math.min(1, ledge.pieces.length / (length * 0.06))
  const size = kind === 'pill' ? 7 : 10
  const count = Math.max(1, Math.floor((length - 40) / 96))
  for (let n = 0; n < count && n / count < share; n += 1) {
    const x = Math.round((length / count) * (n + 0.5))
    const flicker =
      0.86 + 0.14 * Math.sin(time * 9 + n * 2.1) * Math.sin(time * 5.3 + n)
    context.save()
    context.translate(x, ledge.ys[x])
    drawLamp(context, size, flicker)
    context.restore()
  }
}

function drawLamp(
  context: CanvasRenderingContext2D,
  size: number,
  flicker: number
) {
  const middle = -size * 1.1
  const reach = size * 2.6
  const glow = context.createRadialGradient(0, middle, 0, 0, middle, reach)
  glow.addColorStop(0, `rgba(255,190,80,${0.5 * flicker})`)
  glow.addColorStop(1, 'rgba(255,150,40,0)')
  context.fillStyle = glow
  context.beginPath()
  context.arc(0, middle, reach, 0, TAU)
  context.fill()

  context.scale(size, size)
  context.fillStyle = '#c2582a'
  context.beginPath()
  context.moveTo(-1, -0.62)
  context.quadraticCurveTo(0, -0.3, 1, -0.62)
  context.quadraticCurveTo(0.7, 0, 0, 0)
  context.quadraticCurveTo(-0.7, 0, -1, -0.62)
  context.fill()

  const tip = -(1.15 + 0.75 * flicker)
  context.fillStyle = '#ffdf7e'
  context.beginPath()
  context.moveTo(0, tip)
  context.bezierCurveTo(0.42, -1.2, 0.36, -0.6, 0, -0.55)
  context.bezierCurveTo(-0.36, -0.6, -0.42, -1.2, 0, tip)
  context.fill()
}
