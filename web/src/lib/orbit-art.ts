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

/** The art is laid out on a stage of this height; its width is free. */
const STAGE_HEIGHT = 620
/** Where the middle of the disc lies, down the stage. */
const DISC_LEVEL = 0.72
/** How flat the disc looks from the side. The style sheet repeats it. */
const DISC_TILT = 0.229
const DISC_RADIUS = 480
const FULL_TURN = Math.PI * 2

const VIOLET = '187 118 255'
const LILAC = '205 183 255'

/** Four-pointed stars: across, up, size. */
const STARS = [
  [-190, -282, 9],
  [159, -350, 6],
  [234, -120, 11],
  [-253, -95, 5],
  [297, -242, 4],
  [80, 95, 7],
  [-44, -360, 4],
  [-300, -178, 3],
  [-193, 57, 6],
] as const

const RINGS = [75, 109, 117, 166, 212, 225, 292, 343, 426]

function rgb(color: string, alpha: number): string {
  return `rgb(${color} / ${alpha.toFixed(3)})`
}

/** Light that fades out from the middle of an ellipse. */
function glow(
  art: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  color: string,
  alpha: number
) {
  art.save()
  art.translate(x, y)
  art.scale(1, radiusY / radiusX)
  const light = art.createRadialGradient(0, 0, 0, 0, 0, radiusX)
  light.addColorStop(0, rgb(color, alpha))
  light.addColorStop(1, rgb(color, 0))
  art.fillStyle = light
  art.fillRect(-radiusX, -radiusX, radiusX * 2, radiusX * 2)
  art.restore()
}

function drawStar(
  art: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  glow(art, x, y, size * 2, size * 2, LILAC, 0.5)
  art.fillStyle = rgb('255 249 255', 1)
  art.beginPath()
  art.moveTo(x, y - size)
  art.quadraticCurveTo(x + 1, y - 1, x + size * 0.8, y)
  art.quadraticCurveTo(x + 1, y + 1, x, y + size)
  art.quadraticCurveTo(x - 1, y + 1, x - size * 0.8, y)
  art.quadraticCurveTo(x - 1, y - 1, x, y - size)
  art.fill()
}

/** Gives the canvas the pixels of its place on the screen; null without any. */
function openCanvas(canvas: HTMLCanvasElement) {
  const width = canvas.clientWidth
  const height = canvas.clientHeight
  const art = canvas.getContext('2d')
  if (!art || width === 0 || height === 0) return null
  // Soft light needs no more pixels than this, even on a sharper screen.
  const ratio = Math.min(1.5, window.devicePixelRatio || 1)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  art.scale(ratio, ratio)
  art.globalCompositeOperation = 'lighter'
  return { art, width, height }
}

/** What stands still: the light, the stars, the orbits and the rings. */
export function drawOrbitBackdrop(canvas: HTMLCanvasElement) {
  const opened = openCanvas(canvas)
  if (!opened) return
  const { art, width, height } = opened
  const random = createRandom(999)
  const scale = height / STAGE_HEIGHT
  art.translate(width / 2, height * DISC_LEVEL)
  art.scale(scale, scale)

  glow(art, 0, -125, 380, 354, '69 22 122', 0.58)
  glow(art, -50, -100, 285, 247, '107 24 221', 0.43)
  glow(art, 0, 0, 397, 103, '114 40 252', 0.66)
  glow(art, 0, -4, 300, 34, '166 133 249', 0.8)

  const span = width / scale
  for (let i = 0; i < 700; i += 1) {
    const size = random() ** 5 * 1.35 + 0.32
    art.fillStyle = rgb('208 199 255', random() * 0.72)
    art.fillRect((random() - 0.5) * span, random() * -520 + 170, size, size)
  }

  // Orbits around the bear, with a few bodies on them.
  const lean = -0.53
  for (let i = 0; i < 4; i += 1) {
    art.beginPath()
    art.ellipse(0, -134, 264 + i * 11, 87 + i * 34, lean, 0, FULL_TURN)
    art.strokeStyle = rgb(LILAC, 0.16)
    art.lineWidth = 0.75
    art.stroke()
  }
  for (let i = 0; i < 48; i += 1) {
    const angle = random() * FULL_TURN
    const x = (264 + 11 * (i % 4)) * Math.cos(angle)
    const y = (87 + 34 * (i % 4)) * Math.sin(angle)
    art.fillStyle = rgb('191 141 255', random() * 0.65)
    art.beginPath()
    art.arc(
      x * Math.cos(lean) - y * Math.sin(lean),
      x * Math.sin(lean) + y * Math.cos(lean) - 134,
      random() * 2,
      0,
      FULL_TURN
    )
    art.fill()
  }

  // Rings look the same however far the disc has turned, so they stay here,
  // where their lines keep an even width.
  art.lineWidth = 0.8
  art.strokeStyle = rgb('152 110 255', 0.35)
  for (const radius of RINGS) {
    art.beginPath()
    art.ellipse(0, 0, radius, radius * DISC_TILT, 0, 0, FULL_TURN)
    art.stroke()
  }

  // Haze over the disc and light that rises from its middle.
  for (let i = 0; i < 2600; i += 1) {
    const angle = random() * FULL_TURN
    const radius = 65 + random() ** 1.28 * 410
    const size = random() ** 6 * 1.6 + 0.42
    art.fillStyle = rgb(VIOLET, random() * (1 - radius / DISC_RADIUS))
    art.fillRect(
      radius * Math.cos(angle),
      radius * Math.sin(angle) * DISC_TILT + (random() - 0.5) * 34,
      size,
      size
    )
  }
  for (let i = 0; i < 95; i += 1) {
    const top = -Math.sqrt(random()) * 130
    const beam = art.createLinearGradient(0, top, 0, 0)
    beam.addColorStop(0, rgb('105 42 255', 0))
    beam.addColorStop(1, rgb('101 43 255', 0.22))
    art.fillStyle = beam
    art.fillRect((random() - 0.5) * 383, top, random() * 1.3, -top)
  }

  for (const [x, y, size] of STARS) drawStar(art, x, y, size)

  // The light stands around the bear, not in front of its dark screen.
  art.globalCompositeOperation = 'destination-out'
  glow(art, 0, -170, 190, 165, '0 0 0', 1)
}

/**
 * The stage under a bear of blocks: a few fine rings and nothing that glows,
 * so that between the blocks the page stays dark.
 */
export function drawOrbitLines(canvas: HTMLCanvasElement) {
  const opened = openCanvas(canvas)
  if (!opened) return
  const { art, width, height } = opened
  const scale = height / STAGE_HEIGHT
  art.translate(width / 2, height * DISC_LEVEL)
  art.scale(scale, scale)
  art.lineWidth = 0.8 / scale
  for (const [index, radius] of [166, 292, 426].entries()) {
    art.strokeStyle = rgb('152 110 255', 0.3 - index * 0.07)
    art.beginPath()
    art.ellipse(0, 0, radius, radius * DISC_TILT, 0, 0, FULL_TURN)
    art.stroke()
  }
}

/**
 * What turns: dust and arcs of light, drawn from above. The style sheet lays
 * the canvas flat. `dust` adds the colours of a holiday, as `r g b`.
 */
export function drawOrbitDisc(
  canvas: HTMLCanvasElement,
  dust: readonly string[] = []
) {
  const opened = openCanvas(canvas)
  if (!opened) return
  const { art, width } = opened
  const random = createRandom(2027)
  const scale = width / 2 / DISC_RADIUS
  art.translate(width / 2, width / 2)
  art.scale(scale, scale)

  for (let i = 0; i < 155; i += 1) {
    const radius = 40 + random() ** 1.4 * 353
    const start = random() * FULL_TURN
    art.beginPath()
    art.arc(0, 0, radius, start, start + 0.2 + random() * 3)
    art.strokeStyle = rgb(
      '162 107 255',
      random() * 0.4 * (1 - radius / DISC_RADIUS)
    )
    art.lineWidth = random() * 2.4 + 0.6
    art.stroke()
  }
  for (const radius of RINGS) {
    const start = random() * FULL_TURN
    art.beginPath()
    art.arc(0, 0, radius, start, start + 0.5 + random() * 2)
    art.strokeStyle = rgb(LILAC, 0.6)
    art.lineWidth = 2.4
    art.stroke()
  }
  for (let i = 0; i < 9000; i += 1) {
    const angle = random() * FULL_TURN
    const radius = 50 + random() ** 1.28 * 420
    const festive = dust.length > 0 && random() < 0.3
    const color = festive ? dust[Math.floor(random() * dust.length)] : VIOLET
    const size = random() ** 6 * 3 + (festive ? 1.6 : 1)
    art.fillStyle = rgb(color, random() * (1 - radius / DISC_RADIUS))
    art.fillRect(radius * Math.cos(angle), radius * Math.sin(angle), size, size)
  }
  glow(art, 0, 0, 130, 130, '224 170 255', 0.85)
}
