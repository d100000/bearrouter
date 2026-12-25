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
import type { CornerArt } from './corner'
import { drawShape, pick, TAU } from './drawing'

/** Draws a line of short steps that bends on its way, and calls at each. */
function drawStem(
  context: CanvasRenderingContext2D,
  stem: {
    x: number
    y: number
    angle: number
    steps: number
    stride: number
    color: string
    bend: (step: number) => number
    widthAt: (step: number) => number
    alphaAt: (step: number) => number
  },
  onStep: (step: number, x: number, y: number, angle: number) => void
) {
  let { x, y, angle } = stem
  for (let step = 0; step < stem.steps; step += 1) {
    const nextX = x + Math.cos(angle) * stem.stride
    const nextY = y + Math.sin(angle) * stem.stride
    context.globalAlpha = stem.alphaAt(step)
    context.strokeStyle = stem.color
    context.lineWidth = stem.widthAt(step)
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(nextX, nextY)
    context.stroke()
    x = nextX
    y = nextY
    onStep(step, x, y, angle)
    angle += stem.bend(step)
  }
}

/** A plum branch reaches in from the corner. */
export const drawPlum: CornerArt = (context, box) => {
  const { width, height, random, theme } = box
  const buds: { x: number; y: number }[] = []
  const branch = (
    x: number,
    y: number,
    angle: number,
    length: number,
    thickness: number
  ) => {
    drawStem(
      context,
      {
        x,
        y,
        angle,
        steps: 5,
        stride: length / 5,
        color: '#a5594b',
        bend: () => (random() - 0.5) * 0.5,
        widthAt: (step) => thickness * (1 - step / 7),
        alphaAt: () => 0.85,
      },
      (step, atX, atY, atAngle) => {
        if (step === 0) return
        buds.push({
          x: atX + (random() - 0.5) * 6,
          y: atY + (random() - 0.5) * 6,
        })
        if (length <= 46 || step >= 4) return
        const turn = step % 2 ? 0.75 : -0.6
        branch(atX, atY, atAngle + turn, length * 0.42, thickness * 0.6)
      }
    )
  }
  context.lineCap = 'round'
  branch(width + 4, 12, Math.PI - 0.2, Math.min(width * 0.4, 190), 3)
  branch(width + 2, 24, Math.PI - 0.95, Math.min(height * 0.6, 84), 2.2)
  context.globalAlpha = 0.95
  for (const bud of buds) {
    if (random() < 0.24) continue
    context.save()
    context.translate(bud.x, bud.y)
    context.rotate(random() * TAU)
    drawShape(
      context,
      'plum',
      3 + random() * 3.6,
      pick(theme.pile.colors, random())
    )
    context.restore()
  }
}

/** Hearts that get smaller and fainter away from the corner. */
export const drawHearts: CornerArt = (context, box) => {
  const { width, height, random, theme } = box
  for (let i = 0; i < 30; i += 1) {
    const far = 16 + random() ** 1.5 * Math.min(width * 0.4, 230)
    const angle = 0.08 + random() * 1.3
    const x = width - Math.cos(angle) * far
    const y = Math.sin(angle) * far * 0.62 + 6
    if (y > height - 8) continue
    context.save()
    context.translate(x, y)
    context.rotate((random() - 0.5) * 0.8)
    context.globalAlpha = 0.95 - far / 340
    drawShape(
      context,
      'heart',
      3 + random() * 6 * (1 - far / 300),
      pick(theme.pile.colors, random()),
      i % 3 !== 0
    )
    context.restore()
  }
}

/** Two vines with leaves and a few blossoms. */
export const drawVine: CornerArt = (context, box) => {
  const { width, height, random, theme } = box
  const vine = (
    x: number,
    y: number,
    angle: number,
    steps: number,
    bend: number
  ) => {
    drawStem(
      context,
      {
        x,
        y,
        angle,
        steps,
        stride: 4,
        color: '#35c9a5',
        bend: (step) => bend * Math.sin(step / 5.4),
        widthAt: () => 1.3,
        alphaAt: (step) => 0.9 * (1 - step / (steps * 1.3)),
      },
      (step, atX, atY, atAngle) => {
        if (step % 5 !== 3) return
        const side = step % 2 ? 1.1 : -1.1
        context.save()
        context.translate(atX, atY)
        context.rotate(atAngle + side + Math.PI / 2)
        if (step % 15 === 8) {
          const color = pick(theme.pile.colors, random())
          drawShape(context, 'osmanthus', 5, color)
        } else {
          context.translate(0, -5)
          drawShape(context, 'egg', 4, step % 2 ? '#1f9c7f' : '#35c9a5', true)
        }
        context.restore()
      }
    )
  }
  const across = Math.round(Math.min(width * 0.42, 230) / 4)
  const down = Math.round(Math.min(height * 0.7, 100) / 4)
  vine(width, 12, Math.PI - 0.62, across, 0.1)
  vine(width - 14, 0, Math.PI / 2 + 0.5, down, -0.1)
}

/** A quarter of a rangoli around the corner. */
export const drawRangoli: CornerArt = (context, box) => {
  const { width } = box
  const around = (
    far: number,
    count: number,
    draw: (angle: number) => void
  ) => {
    for (let i = 0; i <= count; i += 1) {
      const angle = (i / count) * (Math.PI / 2)
      context.save()
      context.translate(width - Math.cos(angle) * far, Math.sin(angle) * far)
      draw(angle)
      context.restore()
    }
  }
  const petals = (
    far: number,
    count: number,
    size: number,
    color: string,
    outlined: boolean
  ) =>
    around(far, count, (angle) => {
      context.rotate((Math.PI * 3) / 2 - angle)
      drawShape(context, 'petal', size, color, outlined)
    })
  const dots = (far: number, count: number, size: number, color: string) => {
    context.fillStyle = color
    around(far, count, () => {
      context.beginPath()
      context.arc(0, 0, size, 0, TAU)
      context.fill()
    })
  }
  const ring = (far: number, color: string) => {
    context.strokeStyle = color
    context.lineWidth = 1
    context.beginPath()
    context.arc(width, 0, far, Math.PI / 2, Math.PI)
    context.stroke()
  }
  context.globalAlpha = 0.95
  dots(16, 3, 2.2, '#e45bd0')
  petals(32, 5, 8, '#ff9d2e', false)
  ring(46, '#ffc24a')
  context.globalAlpha = 0.85
  dots(52, 11, 1.6, '#ffe08a')
  petals(68, 9, 9, '#e45bd0', true)
  ring(82, '#bda8ff')
  context.globalAlpha = 0.65
  dots(90, 17, 1.5, '#ff9d2e')
  petals(104, 14, 8, '#ffc24a', true)
  context.globalAlpha = 0.4
  dots(120, 24, 1.2, '#ffe08a')
}

/** Three ears of wheat. */
export const drawWheat: CornerArt = (context, box) => {
  const { width, height } = box
  const grain = (step: number, side: number) => {
    context.rotate(side * 0.55)
    context.fillStyle = step % 2 ? '#ffc861' : '#e8a23c'
    context.beginPath()
    context.ellipse(4.6, 0, 4.4, 1.9, 0, 0, TAU)
    context.fill()
    context.strokeStyle = 'rgba(255,214,140,.6)'
    context.lineWidth = 0.6
    context.beginPath()
    context.moveTo(8, 0)
    context.lineTo(15, side * 1.4)
    context.stroke()
  }
  const ear = (y: number, angle: number, length: number, bend: number) => {
    const steps = Math.round(length / 5)
    drawStem(
      context,
      {
        x: width + 2,
        y,
        angle,
        steps,
        stride: 5,
        color: '#d9983f',
        bend: () => bend,
        widthAt: () => 1.2,
        alphaAt: () => 0.85,
      },
      (step, atX, atY, atAngle) => {
        if (step <= steps * 0.42) return
        for (const side of [-1, 1]) {
          context.save()
          context.translate(atX, atY)
          context.rotate(atAngle)
          grain(step, side)
          context.restore()
        }
      }
    )
  }
  const long = Math.min(width * 0.36, 168)
  ear(8, Math.PI - 0.12, long, -0.004)
  ear(16, Math.PI - 0.42, long * 0.82, 0.008)
  ear(24, Math.PI - 0.85, Math.min(height * 0.8, long * 0.62), 0.016)
}
