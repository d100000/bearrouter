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
import { mix, pick, TAU } from './drawing'

/** Needles of ice from the upper edge, denser towards the corner. */
export const drawFrost: CornerArt = (context, box) => {
  const { width, height, radius, random } = box
  context.strokeStyle = box.theme.ink
  const needle = (
    x: number,
    y: number,
    angle: number,
    length: number,
    alpha: number
  ) => {
    const endX = x + Math.cos(angle) * length
    const endY = y + Math.sin(angle) * length
    context.globalAlpha = alpha
    context.lineWidth = 0.55
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(endX, endY)
    const twigs = random() < 0.45 ? 1 + Math.floor(random() * 2) : 0
    for (let i = 0; i < twigs; i += 1) {
      const at = 0.4 + random() * 0.5
      const side = angle + (random() < 0.5 ? -0.75 : 0.75)
      const long = length * (0.12 + random() * 0.14)
      const fromX = mix(x, endX, at)
      const fromY = mix(y, endY, at)
      context.moveTo(fromX, fromY)
      context.lineTo(
        fromX + Math.cos(side) * long,
        fromY + Math.sin(side) * long
      )
    }
    context.stroke()
  }

  const reach = Math.min(width * 0.46, 330)
  let far = radius * 0.45
  while (far < reach) {
    const close = 1 - far / reach
    needle(
      width - far,
      0,
      Math.PI / 2 + (random() - 0.42) * 0.85,
      5 + 30 * close * random() ** 0.8,
      0.14 + 0.62 * close * (0.5 + 0.5 * random())
    )
    far += 2.5 + random() * 6 + far * 0.055
  }
  const side = Math.min(height * 0.85, 130)
  far = radius * 0.7
  while (far < side) {
    const close = 1 - far / side
    needle(
      width,
      far,
      Math.PI + (random() - 0.5) * 0.6,
      5 + 18 * close * random(),
      0.14 + 0.5 * close
    )
    far += 4 + random() * 8 + far * 0.05
  }

  // A web of fine crystals in the corner itself.
  const knots = Array.from({ length: 58 }, () => {
    const angle = (random() * Math.PI) / 2
    const distance = radius * 0.32 + random() ** 1.3 * radius * 1.7
    return {
      x: width - Math.cos(angle) * distance - 2,
      y: Math.sin(angle) * distance + 2,
    }
  })
  context.lineWidth = 0.5
  for (const [i, from] of knots.entries()) {
    for (const to of knots.slice(i + 1)) {
      if (Math.hypot(from.x - to.x, from.y - to.y) > radius * 0.4) continue
      context.globalAlpha = 0.12 + random() * 0.42
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
      context.stroke()
    }
  }
}

/** Three fireworks at the height of their burst. */
export const drawBurst: CornerArt = (context, box) => {
  const { width, height, theme } = box
  const shots = [
    { x: width - 58, y: 46, size: 40, rays: 24 },
    { x: width - 142, y: 30, size: 25, rays: 16 },
    { x: width - 30, y: Math.min(height - 26, 104), size: 22, rays: 16 },
  ]
  context.lineWidth = 0.9
  for (const [n, shot] of shots.entries()) {
    const { x, y, size } = shot
    for (let i = 0; i < shot.rays; i += 1) {
      const angle = (i / shot.rays) * TAU
      const far = size * (i % 2 ? 1 : 0.66)
      const alongX = Math.cos(angle)
      const alongY = Math.sin(angle)
      const endX = x + alongX * far
      const endY = y + alongY * far + size * 0.1
      const color = pick(theme.fall.colors, ((i % 2 ? 0.1 : 0.5) + n * 0.2) % 1)
      context.strokeStyle = color
      context.globalAlpha = 0.75
      context.beginPath()
      context.moveTo(x + alongX * size * 0.28, y + alongY * size * 0.28)
      context.quadraticCurveTo(
        x + alongX * far * 0.75,
        y + alongY * far * 0.75,
        endX,
        endY
      )
      context.stroke()
      context.fillStyle = color
      context.globalAlpha = 1
      context.fillRect(endX - 0.9, endY - 0.9, 1.8, 1.8)
    }
  }
}

/** Eight-pointed stars that fade out from the corner. */
export const drawLattice: CornerArt = (context, box) => {
  const { width, height, theme } = box
  const step = 40
  const reach = Math.min(width * 0.46, 270)
  context.lineWidth = 0.9
  for (let column = 0; column * step < reach; column += 1) {
    for (let row = 0; row * step < height + step; row += 1) {
      const x = width - column * step - 16
      const y = row * step + 16
      const alpha = 0.85 * (1 - Math.hypot(width - x, y * 1.5) / reach)
      if (alpha <= 0.03) continue
      context.globalAlpha = alpha
      context.strokeStyle = (column + row) % 2 ? '#7fe3c9' : theme.ink
      context.beginPath()
      for (const turn of [0, Math.PI / 4]) {
        for (let i = 0; i <= 4; i += 1) {
          const angle = turn + (i * Math.PI) / 2 + Math.PI / 4
          const cornerX = x + Math.cos(angle) * 15
          const cornerY = y + Math.sin(angle) * 15
          if (i === 0) context.moveTo(cornerX, cornerY)
          else context.lineTo(cornerX, cornerY)
        }
      }
      context.moveTo(x + 4.4, y)
      context.arc(x, y, 4.4, 0, TAU)
      context.moveTo(x + 15, y)
      context.lineTo(x + 25, y)
      context.moveTo(x, y + 15)
      context.lineTo(x, y + 25)
      context.stroke()
    }
  }
}

/** Cloud as a row of arcs: the size of each and the way to the next. */
const CLOUD = [
  [9, 13],
  [13, 20],
  [10, 15],
  [7, 10],
]

/** A full moon in the corner, with rings and two lines of cloud. */
export const drawHalo: CornerArt = (context, box) => {
  const { width, theme } = box
  const x = width - 46
  const y = 42
  const light = context.createRadialGradient(x - 6, y - 6, 2, x, y, 25)
  light.addColorStop(0, '#fff3cc')
  light.addColorStop(1, '#ffc94f')
  context.globalAlpha = 0.95
  context.fillStyle = light
  context.beginPath()
  context.arc(x, y, 23, 0, TAU)
  context.fill()

  context.strokeStyle = theme.ink
  context.lineWidth = 0.9
  for (let ring = 0; ring < 6; ring += 1) {
    context.globalAlpha = 0.5 * (1 - ring / 6)
    context.beginPath()
    context.arc(x, y, 32 + ring * 13 + ring * ring * 1.6, 0, TAU)
    context.stroke()
  }

  context.globalAlpha = 1
  context.lineWidth = 1.2
  context.strokeStyle = '#ffe6a6'
  for (const cloud of [
    { x: width - 128, y: 62, scale: 1.25 },
    { x: width - 74, y: 74, scale: 1.1 },
  ]) {
    let from = cloud.x
    context.beginPath()
    context.moveTo(from, cloud.y)
    for (const [size, move] of CLOUD) {
      const way = move * cloud.scale
      context.arc(
        from + way * 0.5,
        cloud.y,
        size * cloud.scale * 0.62,
        Math.PI,
        0
      )
      from += way * 0.95
    }
    context.stroke()
  }
}

/** A cobweb with a spider on its thread. */
export const drawWeb: CornerArt = (context, box) => {
  const { width, height, theme } = box
  const spokes = 8
  const reach = Math.min(width * 0.34, 178)
  const at = (spoke: number, far: number) => {
    const angle = (spoke / (spokes - 1)) * (Math.PI / 2)
    return {
      x: width - Math.cos(angle) * far,
      y: Math.sin(angle) * far,
    }
  }
  context.strokeStyle = theme.ink
  context.lineWidth = 0.9
  context.globalAlpha = 0.62
  context.beginPath()
  for (let spoke = 0; spoke < spokes; spoke += 1) {
    const end = at(spoke, reach * (spoke % 2 ? 1 : 0.88))
    context.moveTo(width, 0)
    context.lineTo(end.x, end.y)
  }
  context.stroke()
  for (let ring = 1; ring < 8; ring += 1) {
    const far = (reach * 0.9 * ring) / 7.4
    const start = at(0, far)
    context.globalAlpha = 0.72 - ring * 0.06
    context.beginPath()
    context.moveTo(start.x, start.y)
    for (let spoke = 1; spoke < spokes; spoke += 1) {
      const sag = at(spoke - 0.5, far * 0.86)
      const end = at(spoke, far)
      context.quadraticCurveTo(sag.x, sag.y, end.x, end.y)
    }
    context.stroke()
  }

  const x = width - reach * 0.62
  const y = Math.min(height - 18, 62)
  context.globalAlpha = 0.9
  context.beginPath()
  context.moveTo(x, 0)
  context.lineTo(x, y)
  for (let leg = 0; leg < 4; leg += 1) {
    for (const side of [-1, 1]) {
      context.moveTo(x, y + 3)
      context.quadraticCurveTo(
        x + side * 7,
        y - 4 + leg * 3,
        x + side * 8.5,
        y + 1 + leg * 4
      )
    }
  }
  context.stroke()
  context.fillStyle = '#ff7a1a'
  context.beginPath()
  context.arc(x, y + 4, 4, 0, TAU)
  context.fill()
}

/** Rows of waves that run out of the corner and calm down on their way. */
export const drawWaves: CornerArt = (context, box) => {
  const { width, height, theme } = box
  const reach = Math.min(width * 0.46, 260)
  const crest = 9
  context.lineCap = 'round'
  for (let row = 0; row < 7; row += 1) {
    const y = 15 + row * 12
    if (y > height - 6) break
    const length = reach * (1 - row * 0.12)
    context.strokeStyle = row % 2 ? '#7fd8ff' : theme.ink
    // Every second row is half a wave aside, like scales.
    for (let x = row % 2 ? crest : 0; x < length; x += crest * 2) {
      const middle = width - x - crest
      context.globalAlpha = 0.85 * (1 - x / length) * (1 - row * 0.09)
      context.lineWidth = 1.2
      context.beginPath()
      context.arc(middle, y, crest, Math.PI, 0)
      context.stroke()
      context.lineWidth = 0.8
      context.beginPath()
      context.arc(middle, y, crest * 0.5, Math.PI, 0)
      context.stroke()
    }
  }
}
