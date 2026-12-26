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

/**
 * Places of the home page blocks. Every block owns one place in the brand's
 * bear and one in a loose field; its way along the routes follows from its
 * random numbers, and a figure is placed once its text is known. The bear repeats public/brand/bear-mark.svg as a solid: x is
 * right, y is up, z faces the viewer, and 1 is half the width of its head.
 */
export type ParticleTargets = {
  count: number
  bear: Float32Array
  normal: Float32Array
  color: Float32Array
  /** Relative size. */
  size: Float32Array
  /** x and y from -1 to 1; z from -1 (far) to 1 (near the viewer). */
  field: Float32Array
  /** 1 for the large blocks that never join a formation. */
  loose: Float32Array
  random: Float32Array
}

type Vector = [x: number, y: number, z: number]
type Block = { position: Vector; normal: Vector; color: Vector; size: number }

// Colours of the mark: its shell from top to bottom, the inside of the ears,
// the screen, the prompt and the cursor.
const SHELL_TOP: Vector = [0.8, 0.66, 1]
const SHELL_MIDDLE: Vector = [0.55, 0.29, 1]
const SHELL_BOTTOM: Vector = [0.4, 0.04, 0.85]
const EAR: Vector = [0.59, 0.35, 1]
const INNER_EAR: Vector = [0.3, 0.08, 0.68]
const SCREEN: Vector = [0.2, 0.1, 0.42]
const PROMPT: Vector = [1, 1, 1]
const CURSOR: Vector = [1, 0.78, 0.2]

/** Colours that sparkle in the shell, and how often each turns up. */
const SPARKS: [Vector, number][] = [
  [[0.95, 0.91, 1], 0.1],
  [[0.9, 0.5, 0.86], 0.08],
  [[0.34, 0.45, 1], 0.08],
  [CURSOR, 0.05],
]

const HEAD: Vector = [1, 0.895, 0.6]
const EAR_CENTER: Vector = [0.63, 0.85, -0.06]
const EAR_RADIUS: Vector = [0.395, 0.395, 0.24]
const INNER_EAR_RADIUS = 0.19
/** Half the width and height of the screen, and its corners. */
const SCREEN_SIZE = [0.744, 0.64] as const
const SCREEN_CORNER = 0.325
const SCREEN_DEPTH = 0.5
/** Lines of the prompt and the cursor: from x, y to x, y. */
const STROKES = [
  { from: [-0.44, 0.22], to: [-0.163, -0.012], color: PROMPT },
  { from: [-0.163, -0.012], to: [-0.44, -0.244], color: PROMPT },
  { from: [0.093, -0.22], to: [0.442, -0.22], color: CURSOR },
] as const
const STROKE_WIDTH = 0.076

/** Shares of the blocks; the head takes the rest. */
const GLYPH_SHARE = 0.16
const EARS_SHARE = 0.22

/** One loose block for this many. */
const LOOSE_EVERY = 100

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function normalize(vector: Vector): Vector {
  const length = Math.hypot(...vector) || 1
  return [vector[0] / length, vector[1] / length, vector[2] / length]
}

function blend(from: Vector, to: Vector, part: number): Vector {
  return [
    from[0] + (to[0] - from[0]) * part,
    from[1] + (to[1] - from[1]) * part,
    from[2] + (to[2] - from[2]) * part,
  ]
}

/** Below 1 inside the head, a box with very round corners. */
function headLevel([x, y, z]: Vector): number {
  const across = (x / HEAD[0]) ** 2
  const up = (y / HEAD[1]) ** 2
  const deep = (z / HEAD[2]) ** 2
  return across * across + up * up + deep * deep
}

/** Negative inside the screen, 0 on its edge. */
function screenDistance(x: number, y: number): number {
  const overX = Math.abs(x) - SCREEN_SIZE[0] + SCREEN_CORNER
  const overY = Math.abs(y) - SCREEN_SIZE[1] + SCREEN_CORNER
  return (
    Math.hypot(Math.max(0, overX), Math.max(0, overY)) +
    Math.min(0, Math.max(overX, overY)) -
    SCREEN_CORNER
  )
}

function shellColor(y: number, light: number): Vector {
  const color =
    y > 0
      ? blend(SHELL_MIDDLE, SHELL_TOP, y / HEAD[1])
      : blend(SHELL_MIDDLE, SHELL_BOTTOM, -y / HEAD[1])
  return blend(color, SHELL_TOP, light)
}

/** One of the sparks, or the colour of the shell itself. */
function sparkle(color: Vector, roll: number): Vector {
  let left = roll
  for (const [spark, share] of SPARKS) {
    left -= share
    if (left < 0) return spark
  }
  return color
}

/** A random direction, thinned out so that a flat side gets its fair share. */
function headDirection(random: () => number): {
  place: Vector
  normal: Vector
} {
  for (;;) {
    const direction = normalize([
      random() * 2 - 1,
      random() * 2 - 1,
      random() * 1.4 - 0.4,
    ])
    const radius = 1 / Math.sqrt(Math.sqrt(headLevel(direction)))
    const place = direction.map((part) => part * radius) as Vector
    const normal = normalize([
      place[0] ** 3 / HEAD[0] ** 4,
      place[1] ** 3 / HEAD[1] ** 4,
      place[2] ** 3 / HEAD[2] ** 4,
    ])
    const slope =
      direction[0] * normal[0] +
      direction[1] * normal[1] +
      direction[2] * normal[2]
    // The back never shows: the bear turns only so far.
    if (normal[2] < -0.55) continue
    if (random() * 6 < (radius * radius) / Math.max(0.2, slope)) {
      return { place, normal }
    }
  }
}

function headBlock(random: () => number): Block {
  for (;;) {
    const { place, normal } = headDirection(random)
    const edge = screenDistance(place[0], place[1])
    const roll = random()
    if (place[2] > 0 && edge < 0) {
      // A few on the dark screen, behind the frame, so that the prompt stands
      // out when the bear turns.
      if (roll > 0.12) continue
      return {
        position: [place[0], place[1], SCREEN_DEPTH],
        normal: [0, 0, 1],
        color: SCREEN,
        size: 0.6,
      }
    }
    // The rim of the screen catches the light.
    const rim = place[2] > 0 ? smoothstep(0.09, 0.02, edge) : 0
    return {
      position: place,
      normal,
      color: sparkle(shellColor(place[1], 0.7 * rim), roll),
      size: 0.85 + 0.35 * random(),
    }
  }
}

function earBlock(random: () => number): Block {
  for (;;) {
    const side = random() < 0.5 ? -1 : 1
    const direction = normalize([
      random() * 2 - 1,
      random() * 2 - 1,
      random() * 1.4 - 0.4,
    ])
    const position: Vector = [
      side * EAR_CENTER[0] + direction[0] * EAR_RADIUS[0],
      EAR_CENTER[1] + direction[1] * EAR_RADIUS[1],
      EAR_CENTER[2] + direction[2] * EAR_RADIUS[2],
    ]
    // Only the part of the ear that shows outside the head.
    if (headLevel(position) < 1) continue
    const inner =
      direction[2] > 0 &&
      Math.hypot(direction[0], direction[1]) * EAR_RADIUS[0] < INNER_EAR_RADIUS
    return {
      position,
      normal: normalize([direction[0], direction[1], direction[2] * 1.6]),
      color: inner
        ? INNER_EAR
        : sparkle(
            blend(EAR, SHELL_TOP, 0.6 * Math.max(0, direction[1])),
            random()
          ),
      size: inner ? 0.75 : 0.9 + 0.2 * random(),
    }
  }
}

/**
 * Places blocks one by one, away from those that are there already, so that
 * they cover the surface evenly instead of in clumps.
 */
function spreadBlocks(
  count: number,
  spacing: number,
  place: () => Block
): Block[] {
  // A grid of cells as wide as the spacing: only neighbours can be too close.
  const cells = new Map<number, Vector[]>()
  const cellOf = (x: number, y: number, z: number) => (x * 512 + y) * 512 + z
  const at = (part: number) => Math.floor(part / spacing) + 256
  const isFree = ([x, y, z]: Vector) => {
    for (let i = at(x) - 1; i <= at(x) + 1; i += 1) {
      for (let j = at(y) - 1; j <= at(y) + 1; j += 1) {
        for (let k = at(z) - 1; k <= at(z) + 1; k += 1) {
          for (const other of cells.get(cellOf(i, j, k)) ?? []) {
            const dx = other[0] - x
            const dy = other[1] - y
            const dz = other[2] - z
            if (dx * dx + dy * dy + dz * dz < spacing * spacing) return false
          }
        }
      }
    }
    return true
  }
  return Array.from({ length: count }, () => {
    let block = place()
    for (
      let attempt = 0;
      attempt < 4 && !isFree(block.position);
      attempt += 1
    ) {
      block = place()
    }
    const [x, y, z] = block.position
    const cell = cellOf(at(x), at(y), at(z))
    const others = cells.get(cell)
    if (others) others.push(block.position)
    else cells.set(cell, [block.position])
    return block
  })
}

/** Filled round strokes, a little in front of the screen. */
function glyphBlock(random: () => number): Block {
  const lengths = STROKES.map(
    ({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]) + 0.15
  )
  let left = random() * lengths.reduce((sum, length) => sum + length, 0)
  let chosen = 0
  while (chosen < STROKES.length - 1 && left > lengths[chosen]) {
    left -= lengths[chosen]
    chosen += 1
  }
  const { from, to, color } = STROKES[chosen]
  const along = random()
  const angle = random() * Math.PI * 2
  const radius = Math.sqrt(random()) * STROKE_WIDTH
  return {
    position: [
      from[0] + (to[0] - from[0]) * along + Math.cos(angle) * radius,
      from[1] + (to[1] - from[1]) * along + Math.sin(angle) * radius,
      HEAD[2] + 0.04 * random(),
    ],
    normal: [0, 0, 1],
    color,
    size: 0.62,
  }
}

/** Build the swarm. The same count always gives the same drawing. */
export function createParticleTargets(count: number): ParticleTargets {
  const random = createRandom(20260726)
  const targets: ParticleTargets = {
    count,
    bear: new Float32Array(count * 3),
    normal: new Float32Array(count * 3),
    color: new Float32Array(count * 3),
    size: new Float32Array(count),
    field: new Float32Array(count * 3),
    loose: new Float32Array(count),
    random: new Float32Array(count * 4),
  }
  const glyph = Math.round(count * GLYPH_SHARE)
  const ears = Math.round(count * EARS_SHARE)
  const head = count - glyph - ears

  // Half as far apart as evenly spread blocks could be leaves room to place.
  const spacing = Math.sqrt(4.6 / head)
  const blocks = [
    ...spreadBlocks(head, spacing, () => headBlock(random)),
    ...spreadBlocks(ears, spacing, () => earBlock(random)),
    ...spreadBlocks(glyph, spacing * 0.4, () => glyphBlock(random)),
  ]

  for (const [index, block] of blocks.entries()) {
    targets.bear.set(block.position, index * 3)
    targets.normal.set(block.normal, index * 3)
    targets.color.set(block.color, index * 3)
    targets.size[index] = block.size
    targets.field.set(
      [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1],
      index * 3
    )
    targets.loose[index] = index % LOOSE_EVERY === 0 ? 1 : 0
    targets.random.set([random(), random(), random(), random()], index * 4)
  }
  return targets
}

/**
 * Covers the sides of the bear that face up with the colours of a holiday,
 * given as `r g b`.
 */
export function dustBear(
  targets: ParticleTargets,
  dust: readonly string[]
): ParticleTargets {
  const random = createRandom(20261225)
  const colors = dust.map((color) =>
    color.split(' ').map((part) => Number(part) / 255)
  )
  for (let index = 0; index < targets.count; index += 1) {
    const up = targets.normal[index * 3 + 1] + 0.14 * Math.sin(index * 0.7)
    if (random() > (up - 0.62) / 0.4) continue
    targets.color.set(colors[Math.floor(random() * colors.length)], index * 3)
    targets.bear[index * 3 + 1] += 0.04 * random()
  }
  return targets
}

/** Scroll position at which a box is in place: the first screen needs none. */
export function getRestingScroll(center: number, screenHeight: number): number {
  return center < screenHeight ? 0 : center - screenHeight / 2
}

/** Coming apart and together takes at most this many screens of scrolling. */
const LONGEST_CHANGE = 1.3

/**
 * How far each formation is put together at a scroll position, 0 to 1. Every
 * one is whole around its own stop; in between the blocks have burst over the
 * whole screen and stay there until the next stop comes near.
 *
 * @param stops Resting scroll of each formation, from the top of the page
 *   down; null for one that the page lacks.
 */
export function getForms(
  stops: (number | null)[],
  scroll: number,
  screenHeight: number
): number[] {
  return stops.map((stop, index) => {
    if (stop === null) return 0
    const gaps = stops
      .filter((other, place) => other !== null && place !== index)
      .map((other) => Math.abs((other ?? 0) - stop))
    const change = Math.min(LONGEST_CHANGE * screenHeight, ...gaps)
    return 1 - smoothstep(0.14, 0.46, Math.abs(scroll - stop) / change)
  })
}

export type Figure = {
  /** x from -1 to 1, y in the same units, z a little deep. */
  places: Float32Array
  /** Width of the figure for a height of 1. */
  aspect: number
}

/** Height of the letters while their blocks are placed, in pixels. */
const FIGURE_PIXELS = 160
const FIGURE_DEPTH = 0.07

/**
 * Spreads the blocks evenly over the letters of a short text. Null when the
 * browser cannot draw it.
 */
export function createFigure(
  text: string,
  fontFamily: string,
  count: number
): Figure | null {
  const canvas = document.createElement('canvas')
  const art = canvas.getContext('2d', { willReadFrequently: true })
  if (!art || !text) return null
  const font = `800 ${FIGURE_PIXELS}px ${fontFamily}`
  art.font = font
  const size = art.measureText(text)
  const width = Math.ceil(size.width)
  const height = Math.ceil(
    size.actualBoundingBoxAscent + size.actualBoundingBoxDescent
  )
  if (!width || !height) return null
  canvas.width = width
  canvas.height = height
  // A new size resets the canvas, and its font with it.
  art.font = font
  art.fillText(text, 0, size.actualBoundingBoxAscent)
  const { data } = art.getImageData(0, 0, width, height)

  const places = new Float32Array(count * 3)
  let placed = 0
  // Two irrational steps cover the box evenly; keep what falls on a letter.
  for (let step = 1; placed < count && step < count * 40; step += 1) {
    const x = (step * 0.7548776662466927) % 1
    const y = (step * 0.5698402909980532) % 1
    const pixel = Math.floor(y * height) * width + Math.floor(x * width)
    if (data[pixel * 4 + 3] < 128) continue
    places.set(
      [
        x * 2 - 1,
        ((1 - y * 2) * height) / width,
        placed % 2 === 0 ? FIGURE_DEPTH : -FIGURE_DEPTH,
      ],
      placed * 3
    )
    placed += 1
  }
  return placed === count ? { places, aspect: width / height } : null
}
