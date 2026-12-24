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
 * Targets of the home page particles. Every particle owns one place in each
 * formation, so the same swarm can become a brain, a light bulb or a loose
 * field. The surfaces are computed here; x is right, y is up and z faces the
 * viewer, with a radius of about 1.
 */
export type ParticleTargets = {
  count: number
  brain: Float32Array
  brainNormal: Float32Array
  brainColor: Float32Array
  /** Relative size, smaller inside the folds. */
  brainSize: Float32Array
  bulb: Float32Array
  bulbNormal: Float32Array
  bulbColor: Float32Array
  /** x and y from -1 to 1; z from -1 (far) to 1 (near the viewer). */
  field: Float32Array
  /** 1 for the large pyramids that never join a formation. */
  loose: Float32Array
  random: Float32Array
}

type Vector = [x: number, y: number, z: number]
type SurfacePoint = { position: Vector; normal: Vector; size: number }

const GOLD: Vector = [1, 0.66, 0.08]
const YELLOW: Vector = [1, 0.8, 0.05]
const WHITE: Vector = [0.95, 0.91, 1]
const VIOLET: Vector = [0.56, 0.3, 1]
const TEAL: Vector = [0.1, 0.72, 0.55]
const PINK: Vector = [0.95, 0.55, 0.78]
const BLUE: Vector = [0.22, 0.5, 0.95]

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))

/** One loose pyramid for this many particles. */
const LOOSE_EVERY = 140

function smoothstep(from: number, to: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

function normalize(vector: Vector): Vector {
  const length = Math.hypot(...vector) || 1
  return [vector[0] / length, vector[1] / length, vector[2] / length]
}

/** Evenly spread directions, from the top of a sphere to its bottom. */
function sphereDirection(index: number, count: number): Vector {
  const y = 1 - (2 * (index + 0.5)) / count
  const ring = Math.sqrt(1 - y * y)
  const angle = index * GOLDEN_ANGLE
  return [Math.cos(angle) * ring, y, Math.sin(angle) * ring]
}

/** 0 in a fold, 1 on the ridge between two folds. */
function foldHeight([x, y, z]: Vector): number {
  const warpA = 1.9 * Math.sin(3.1 * y + 1.3) + 1.4 * Math.sin(4.3 * z)
  const warpB = 1.7 * Math.sin(3.7 * z + 0.6) + 1.2 * Math.sin(5.1 * x)
  const first = Math.abs(Math.sin(8.4 * z + warpA))
  const second = Math.abs(Math.sin(7.8 * y + warpB))
  return Math.sqrt(first * second)
}

function cerebrumPoint(index: number, count: number): SurfacePoint {
  const direction = sphereDirection(index, count)
  const side = direction[0] < 0 ? -1 : 1
  const fold = foldHeight([
    Math.abs(direction[0]),
    direction[1] + side * 0.12,
    direction[2],
  ])
  const front = smoothstep(0, 1, direction[2])
  // The gap between the hemispheres, and the one above the temporal lobe.
  const middle = Math.exp(-((direction[0] / 0.09) ** 2))
  const lobeLine = direction[1] + 0.12 - 0.3 * direction[2]
  const lateral =
    smoothstep(0.35, 0.7, Math.abs(direction[0])) *
    Math.exp(-((lobeLine / 0.055) ** 2))
  const radius = 1 + 0.1 * (fold - 0.6) - 0.13 * middle - 0.09 * lateral

  const x = direction[0] * radius * 0.72 * (1 - 0.16 * front)
  let y = direction[1] * radius * 0.78
  if (y < -0.2) y = -0.2 + (y + 0.2) * 0.62
  const z = direction[2] * radius * 0.94
  return {
    position: [x + side * 0.02, y + 0.12, z],
    normal: normalize([
      direction[0] / 0.72,
      direction[1] / 0.7,
      direction[2] / 0.94,
    ]),
    size: Math.max(
      0.22,
      0.2 + 1.05 * fold ** 1.6 - 0.5 * Math.max(middle, lateral)
    ),
  }
}

function cerebellumPoint(index: number, count: number): SurfacePoint {
  const direction = sphereDirection(index, count)
  const band = Math.abs(Math.sin(direction[1] * 11))
  const radius = 1 + 0.05 * band
  return {
    position: [
      direction[0] * radius * 0.46,
      direction[1] * radius * 0.22 - 0.4,
      direction[2] * radius * 0.3 - 0.52,
    ],
    normal: normalize([
      direction[0] / 0.46,
      direction[1] / 0.22,
      direction[2] / 0.3,
    ]),
    size: 0.45 + 0.35 * band,
  }
}

function stemPoint(index: number, count: number): SurfacePoint {
  const along = (index + 0.5) / count
  const angle = index * GOLDEN_ANGLE
  const radius = 0.15 - 0.06 * along
  return {
    position: [
      Math.cos(angle) * radius,
      -0.3 - 1.2 * along,
      Math.sin(angle) * radius - 0.18 - 0.12 * along,
    ],
    normal: [Math.cos(angle), 0, Math.sin(angle)],
    size: 0.6 - 0.25 * along,
  }
}

/** Outline of the bulb: radius at a height between -0.95 and 0.95. */
function bulbRadius(y: number): number {
  if (y < -0.55) {
    const thread = 0.018 * Math.sin((y + 0.55) * 62)
    return y < -0.86 ? 0.22 * smoothstep(-1, -0.86, y) : 0.235 + thread
  }
  const globe = Math.sqrt(Math.max(0, 0.62 ** 2 - (y - 0.33) ** 2))
  const neck = 0.24 + 0.3 * smoothstep(-0.55, 0.15, y)
  return y > 0.1 ? globe : Math.max(globe, neck)
}

/** Heights at which the bulb surface is split into equal areas. */
function bulbHeights(count: number): number[] {
  const steps = 400
  const areas = [0]
  for (let step = 0; step < steps; step += 1) {
    const y = 0.95 - (1.9 * (step + 0.5)) / steps
    const slope = (bulbRadius(y - 0.002) - bulbRadius(y + 0.002)) / 0.004
    areas.push(areas[step] + bulbRadius(y) * Math.hypot(1, Math.min(6, slope)))
  }
  const heights: number[] = []
  let step = 0
  for (let index = 0; index < count; index += 1) {
    const wanted = ((index + 0.5) / count) * areas[steps]
    while (areas[step + 1] < wanted) step += 1
    const part = (wanted - areas[step]) / (areas[step + 1] - areas[step])
    heights.push(0.95 - (1.9 * (step + part)) / steps)
  }
  return heights
}

function bulbPoint(index: number, y: number): SurfacePoint {
  const angle = index * GOLDEN_ANGLE
  const radius = bulbRadius(y)
  const slope = (bulbRadius(y + 0.01) - bulbRadius(y - 0.01)) / 0.02
  return {
    position: [Math.cos(angle) * radius, y, Math.sin(angle) * radius],
    normal: normalize([Math.cos(angle), -slope, Math.sin(angle)]),
    size: 1,
  }
}

/** The glowing coil inside the bulb. */
function filamentPoint(random: () => number): SurfacePoint {
  const along = random() * 2 - 1
  const turn = along * 14
  const thickness = 0.035 * random()
  return {
    position: [
      along * 0.24,
      0.3 + Math.cos(turn) * (0.09 + thickness) + 0.08 * (1 - along * along),
      Math.sin(turn) * (0.09 + thickness),
    ],
    normal: [0, 0, 1],
    size: 1,
  }
}

function pickColor(weights: [Vector, number][], roll: number): Vector {
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0)
  let left = roll * total
  for (const [color, weight] of weights) {
    left -= weight
    if (left <= 0) return color
  }
  return weights[0][0]
}

/** Patches of one leading colour, with gold gathering along the underside. */
function brainColor([x, y, z]: Vector, roll: number): Vector {
  const patch = Math.sin(3.4 * x + 1.8 * Math.sin(2.6 * z + 0.5) + 2.2 * y)
  const other = Math.sin(3.9 * z - 2.1 * y + 1.6 * Math.sin(3 * x + 1))
  const under = smoothstep(0.05, -0.3, y)
  return pickColor(
    [
      [WHITE, 0.25 + 2.4 * smoothstep(0.1, 0.8, patch)],
      [GOLD, 0.7 + 1.6 * smoothstep(0, 0.9, -patch) + 2.2 * under],
      [YELLOW, 0.1 + 3 * under],
      [VIOLET, 0.35 + 1.8 * smoothstep(0.2, 0.9, other)],
      [TEAL, 0.25 + 1.2 * smoothstep(0.2, 0.9, -other)],
      [PINK, 0.3 + 0.6 * smoothstep(0.3, 0.9, other)],
      [BLUE, 0.16],
    ],
    roll
  )
}

/** Violet on one side, teal and gold on the other, like light in glass. */
function glassColor([x, y, z]: Vector, roll: number): Vector {
  const side = Math.sin(2.6 * x + 1.7 * y + 1.4 * Math.sin(2 * z))
  return pickColor(
    [
      [GOLD, 0.6 + 2.6 * smoothstep(0, 0.9, side)],
      [VIOLET, 0.6 + 2.4 * smoothstep(0, 0.9, -side)],
      [TEAL, 0.5 + 0.8 * smoothstep(0.1, 0.8, y)],
      [WHITE, 0.35],
      [PINK, 0.3],
    ],
    roll
  )
}

/** Build the swarm. The same count always gives the same drawing. */
export function createParticleTargets(count: number): ParticleTargets {
  const random = createRandom(20260726)
  const targets: ParticleTargets = {
    count,
    brain: new Float32Array(count * 3),
    brainNormal: new Float32Array(count * 3),
    brainColor: new Float32Array(count * 3),
    brainSize: new Float32Array(count),
    bulb: new Float32Array(count * 3),
    bulbNormal: new Float32Array(count * 3),
    bulbColor: new Float32Array(count * 3),
    field: new Float32Array(count * 3),
    loose: new Float32Array(count),
    random: new Float32Array(count * 4),
  }
  const cerebellum = Math.round(count * 0.1)
  const stem = Math.round(count * 0.065)
  const cerebrum = count - cerebellum - stem
  const filament = Math.round(count * 0.07)
  const heights = bulbHeights(count - filament)

  for (let index = 0; index < count; index += 1) {
    let brain: SurfacePoint
    if (index < cerebrum) {
      brain = cerebrumPoint(index, cerebrum)
    } else if (index < cerebrum + cerebellum) {
      brain = cerebellumPoint(index - cerebrum, cerebellum)
    } else {
      brain = stemPoint(index - cerebrum - cerebellum, stem)
    }
    const glass = index < heights.length
    const bulb = glass
      ? bulbPoint(index, heights[index])
      : filamentPoint(random)

    targets.brain.set(brain.position, index * 3)
    targets.brainNormal.set(brain.normal, index * 3)
    targets.brainColor.set(brainColor(brain.position, random()), index * 3)
    targets.brainSize[index] = brain.size
    targets.bulb.set(bulb.position, index * 3)
    targets.bulbNormal.set(bulb.normal, index * 3)
    targets.bulbColor.set(
      glass
        ? glassColor(bulb.position, random())
        : pickColor(
            [
              [WHITE, 3],
              [YELLOW, 1],
            ],
            random()
          ),
      index * 3
    )
    targets.field.set(
      [random() * 2 - 1, random() * 2 - 1, random() * 2 - 1],
      index * 3
    )
    targets.loose[index] = index % LOOSE_EVERY === 0 ? 1 : 0
    targets.random.set([random(), random(), random(), random()], index * 4)
  }
  return targets
}

/** Scroll position at which a box is in place: the first screen needs none. */
export function getRestingScroll(center: number, screenHeight: number): number {
  return center < screenHeight ? 0 : center - screenHeight / 2
}

/**
 * Pixels below the middle of the screen. A formation sits exactly on its box
 * at the resting scroll and moves at half the speed of the page around it.
 *
 * @param center Middle of the box, in pixels from the top of the page.
 */
export function getScreenOffset(
  center: number,
  scroll: number,
  screenHeight: number
): number {
  const resting = getRestingScroll(center, screenHeight)
  return center - resting - screenHeight / 2 - (scroll - resting) * 0.5
}

/** Resting scroll of each formation. A page may lack the later two. */
export type StageStops = {
  opening: number
  bulb: number | null
  closing: number | null
}

export type Stage = {
  /** How far each shape is put together, 0 to 1. */
  brain: number
  bulb: number
  /** 0 where the page is only text: nothing is drawn there. */
  visible: number
  /** The brain stands at the end of the page instead of the start. */
  closing: boolean
}

/**
 * What the swarm does at a scroll position: the brain flies over and turns
 * into the bulb, the bulb comes apart and is gone before the plans, and the
 * brain gathers again at the end of the page.
 */
export function getStage(
  stops: StageStops,
  scroll: number,
  screenHeight: number
): Stage {
  const last = stops.bulb ?? stops.opening
  if (stops.closing !== null && scroll > (last + stops.closing) / 2) {
    const ahead = (stops.closing - scroll) / screenHeight
    return {
      brain: 1 - smoothstep(0.1, 0.6, ahead),
      bulb: 0,
      visible: 1 - smoothstep(0.35, 0.7, ahead),
      closing: true,
    }
  }

  const behind = (scroll - last) / screenHeight
  const whole = 1 - smoothstep(0.12, 0.6, behind)
  const visible = 1 - smoothstep(0.15, 0.55, behind)
  if (stops.bulb === null) {
    return { brain: whole, bulb: 0, visible, closing: false }
  }
  if (scroll >= stops.bulb) {
    return { brain: 0, bulb: whole, visible, closing: false }
  }
  const way = (scroll - stops.opening) / (stops.bulb - stops.opening)
  return {
    brain: 1,
    bulb: smoothstep(0.1, 0.85, way),
    visible: 1,
    closing: false,
  }
}
