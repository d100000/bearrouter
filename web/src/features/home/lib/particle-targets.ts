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

// Colours of the mark. Its shell runs from white where the light falls, over
// the violet of the brand, to a deep violet in the shade.
const SHELL_LIT: Vector = [0.97, 0.96, 1]
const SHELL_PALE: Vector = [0.78, 0.69, 1]
const SHELL_VIOLET: Vector = [0.5, 0.32, 1]
const SHELL_DEEP: Vector = [0.36, 0.2, 0.9]
/** Patches in the shade, as on a surface that mirrors its surroundings. */
const SHADE_TEAL: Vector = [0.2, 0.79, 0.65]
const SHADE_AMBER: Vector = [1, 0.72, 0.16]
const INNER_EAR: Vector = [0.3, 0.16, 0.7]
const SCREEN: Vector = [0.27, 0.17, 0.6]
const PROMPT: Vector = [1, 1, 1]
const CURSOR: Vector = [1, 0.78, 0.2]

/** Where the light comes from: the upper left, in front. */
const LIGHT: Vector = [-0.5, 0.62, 0.6]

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

/**
 * Shares of the blocks that draw the bear: its shell with its ears, the dark
 * screen, the prompt with its cursor. The shares follow the area of each, so
 * that the blocks lie equally far apart everywhere. The other blocks wait
 * inside the head, unseen, until the bear comes apart.
 */
const SHELL_SHARE = 0.234
/** The part of the shell that the ears are, by their area. */
const EARS_PART = 0.19
const SCREEN_SHARE = 0.024
const GLYPH_SHARE = 0.017
/** Edge of a block for a distance of 1 to its neighbours, in block sizes. */
const BLOCK_FILL = 17
/** Blocks of the screen lie this much further apart, and are smaller. */
const SCREEN_SPREAD = 1.3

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

/** Distance from a point of the screen to the nearest line of the prompt. */
function strokeDistance(x: number, y: number): number {
  return Math.min(
    ...STROKES.map(({ from, to }) => {
      const alongX = to[0] - from[0]
      const alongY = to[1] - from[1]
      const part = Math.min(
        1,
        Math.max(
          0,
          ((x - from[0]) * alongX + (y - from[1]) * alongY) /
            (alongX * alongX + alongY * alongY)
        )
      )
      return Math.hypot(
        x - from[0] - alongX * part,
        y - from[1] - alongY * part
      )
    })
  )
}

/**
 * The colour of the shell at a place: lit from the upper left, in zones that
 * each hold one colour, as painted on. Nothing here is random, so neighbours
 * agree and the colours lie in patches.
 */
function shellColor([x, y, z]: Vector, normal: Vector, rim: number): Vector {
  const facing =
    (normal[0] * LIGHT[0] + normal[1] * LIGHT[1] + normal[2] * LIGHT[2]) /
    Math.hypot(...LIGHT)
  // The flat front would be one colour: the light also falls off across it.
  const light =
    0.6 * facing +
    0.21 * (y * 1.1 - x) +
    0.07 * Math.sin(x * 4.4 + y * 2.3) +
    0.5 * rim
  const patch =
    Math.sin(x * 3.9 + 1.2) * Math.sin(y * 4.3 - 0.5) +
    0.6 * Math.sin(z * 6 + x * 2.6 - y)
  if (light < 0.3 && patch > 0.98) return SHADE_TEAL
  if (light < 0.2 && patch < -1.04) return SHADE_AMBER
  const pale = blend(SHELL_VIOLET, SHELL_PALE, smoothstep(0.3, 0.38, light))
  const lit = blend(pale, SHELL_LIT, smoothstep(0.52, 0.6, light))
  return blend(SHELL_DEEP, lit, smoothstep(0.04, 0.12, light))
}

/** A random place on the head, thinned out so that a flat side gets its fair share. */
function headPlace(random: () => number): { place: Vector; normal: Vector } {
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
    if (normal[2] < -0.35) continue
    if (random() * 6 < (radius * radius) / Math.max(0.2, slope)) {
      return { place, normal }
    }
  }
}

function shellBlock(random: () => number, size: number): Block {
  for (;;) {
    const { place, normal } = headPlace(random)
    const edge = screenDistance(place[0], place[1])
    // The screen has blocks of its own.
    if (place[2] > 0 && edge < 0) continue
    // The rim of the screen catches the light.
    const rim = place[2] > 0 ? smoothstep(0.07, 0.01, edge) : 0
    return {
      position: place,
      normal,
      color: shellColor(place, normal, rim * 0.5),
      size,
    }
  }
}

/** A few small blocks on the dark screen, clear of the prompt in front. */
function screenBlock(random: () => number, size: number): Block {
  for (;;) {
    const x = (random() * 2 - 1) * SCREEN_SIZE[0]
    const y = (random() * 2 - 1) * SCREEN_SIZE[1]
    if (screenDistance(x, y) > -0.05) continue
    if (strokeDistance(x, y) < STROKE_WIDTH * 2) continue
    return {
      position: [x, y, SCREEN_DEPTH],
      normal: [0, 0, 1],
      color: SCREEN,
      size: size * 0.5,
    }
  }
}

function earBlock(random: () => number, size: number): Block {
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
    const normal = normalize([direction[0], direction[1], direction[2] * 1.6])
    const inner =
      direction[2] > 0 &&
      Math.hypot(direction[0], direction[1]) * EAR_RADIUS[0] < INNER_EAR_RADIUS
    return {
      position,
      normal,
      color: inner ? INNER_EAR : shellColor(position, normal, 0),
      size: inner ? size * 0.7 : size,
    }
  }
}

/** Filled round strokes, a little in front of the screen. */
function glyphBlock(random: () => number, size: number): Block {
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
      HEAD[2] + 0.03,
    ],
    normal: [0, 0, 1],
    color,
    size,
  }
}

/**
 * Places blocks one by one, none nearer to another than the spacing, so that
 * they lie equally far apart, as dots in print, and no two overlap. Where no
 * room is left the spacing gives way a little.
 */
function packBlocks(
  count: number,
  spacing: number,
  place: () => Block
): Block[] {
  // A grid of cells as wide as the first spacing: only neighbours can be too
  // close.
  const cells = new Map<number, Vector[]>()
  const cellOf = (x: number, y: number, z: number) => (x * 512 + y) * 512 + z
  const at = (part: number) => Math.floor(part / spacing) + 256
  let apart = spacing
  const isFree = ([x, y, z]: Vector) => {
    for (let i = at(x) - 1; i <= at(x) + 1; i += 1) {
      for (let j = at(y) - 1; j <= at(y) + 1; j += 1) {
        for (let k = at(z) - 1; k <= at(z) + 1; k += 1) {
          for (const other of cells.get(cellOf(i, j, k)) ?? []) {
            const dx = other[0] - x
            const dy = other[1] - y
            const dz = other[2] - z
            if (dx * dx + dy * dy + dz * dz < apart * apart) return false
          }
        }
      }
    }
    return true
  }
  const blocks: Block[] = []
  let misses = 0
  while (blocks.length < count) {
    const block = place()
    if (!isFree(block.position)) {
      misses += 1
      if (misses > 30) {
        apart *= 0.985
        misses = 0
      }
      continue
    }
    misses = 0
    const [x, y, z] = block.position
    const cell = cellOf(at(x), at(y), at(z))
    const others = cells.get(cell)
    if (others) others.push(block.position)
    else cells.set(cell, [block.position])
    blocks.push(block)
  }
  return blocks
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
  const shell = Math.round(count * SHELL_SHARE)
  const screen = Math.round(count * SCREEN_SHARE)
  const glyph = Math.round(count * GLYPH_SHARE)

  // As far apart as blocks placed at random come to lie on the shell.
  const spacing = Math.sqrt(3.7 / shell)
  const size = spacing * BLOCK_FILL
  const blocks = [
    // Head and ears together, so that none of the one lies on one of the other.
    ...packBlocks(shell, spacing, () =>
      random() < EARS_PART ? earBlock(random, size) : shellBlock(random, size)
    ),
    ...packBlocks(screen, spacing * SCREEN_SPREAD, () =>
      screenBlock(random, size)
    ),
    ...packBlocks(glyph, spacing * 0.72, () => glyphBlock(random, size * 0.86)),
  ]
  // Waiting inside the head, too small to see.
  while (blocks.length < count) {
    blocks.push({
      position: [
        (random() - 0.5) * HEAD[0],
        (random() - 0.5) * HEAD[1],
        (random() - 0.5) * HEAD[2],
      ],
      normal: [0, 0, 1],
      color: SCREEN,
      size: 0,
    })
  }
  // A slow machine draws only the first blocks: every part keeps its share.
  for (let index = blocks.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1))
    ;[blocks[index], blocks[other]] = [blocks[other], blocks[index]]
  }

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
 * given as `r g b`. It lies as snow does: down to an uneven edge, and one
 * colour next to the other in patches, not mixed.
 */
export function dustBear(
  targets: ParticleTargets,
  dust: readonly string[]
): ParticleTargets {
  const colors = dust.map((color) =>
    color.split(' ').map((part) => Number(part) / 255)
  )
  for (let index = 0; index < targets.count; index += 1) {
    const x = targets.bear[index * 3]
    const z = targets.bear[index * 3 + 2]
    const edge = 0.72 + 0.1 * Math.sin(x * 5.1 + z * 3.3)
    if (targets.size[index] === 0 || targets.normal[index * 3 + 1] < edge) {
      continue
    }
    const patch = Math.sin(x * 2.3 - z * 1.7 + 0.6) * 0.5 + 0.5
    targets.color.set(
      colors[Math.min(colors.length - 1, Math.floor(patch * colors.length))],
      index * 3
    )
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
  /**
   * Four numbers for every block: x from -1 to 1, y in the same units, z a
   * little deep, and its size, which is 0 for a block that the figure does not
   * need.
   */
  places: Float32Array
  /** Width of the figure for a height of 1. */
  aspect: number
}

/** Height of the letters while their blocks are placed, in pixels. */
const FIGURE_PIXELS = 160
const FIGURE_DEPTH = 0.07
/** The share of the blocks that write the figure; the others wait unseen. */
const FIGURE_SHARE = 0.85
/** Edge of a block for a distance of 1 to its neighbours, in block sizes. */
const FIGURE_FILL = 17

/**
 * Sets blocks on the letters of a short text in rows, each row shifted by half
 * a step against the one above, as dots in print: equally far apart and none
 * over another. Null when the browser cannot draw the text.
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

  let ink = 0
  for (let pixel = 3; pixel < data.length; pixel += 4) {
    if (data[pixel] >= 128) ink += 1
  }
  if (ink === 0) return null
  // Rows of dots that lie this far apart cover the ink with the blocks at hand.
  const rowRatio = Math.sqrt(3) / 2
  const step = Math.sqrt(ink / (rowRatio * count * FIGURE_SHARE))
  const places = new Float32Array(count * 4)
  let placed = 0
  for (let row = 0; placed < count; row += 1) {
    const y = (row + 0.5) * step * rowRatio
    if (y >= height) break
    for (
      let x = (row % 2 === 0 ? 0.25 : 0.75) * step;
      placed < count && x < width;
      x += step
    ) {
      if (data[(Math.floor(y) * width + Math.floor(x)) * 4 + 3] < 128) continue
      places.set(
        [
          (x / width) * 2 - 1,
          ((1 - (y / height) * 2) * height) / width,
          row % 2 === 0 ? FIGURE_DEPTH : -FIGURE_DEPTH,
          ((step * 2) / width) * FIGURE_FILL,
        ],
        placed * 4
      )
      placed += 1
    }
  }
  if (placed === 0) return null
  // The blocks left over wait in the middle of the figure.
  for (let index = placed; index < count; index += 1) {
    const taken = (index * 7919) % placed
    places.set(places.subarray(taken * 4, taken * 4 + 2), index * 4)
  }
  return { places, aspect: width / height }
}
