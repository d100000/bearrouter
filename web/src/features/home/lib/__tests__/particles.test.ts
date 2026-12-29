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
import { afterEach, describe, expect, test, vi } from 'vitest'

import {
  createFigure,
  createParticleTargets,
  dustBear,
  getForms,
  getRestingScroll,
} from '../particle-targets'
import { PointerTrail, TRAIL_LENGTH } from '../pointer-trail'

describe('particle targets', () => {
  test('gives every block a finite place in and around the bear', () => {
    const targets = createParticleTargets(1200)

    for (const [name, values, size] of [
      ['bear', targets.bear, 3],
      ['field', targets.field, 3],
      ['random', targets.random, 4],
    ] as const) {
      expect(values, name).toHaveLength(1200 * size)
      expect(
        values.every((value) => Math.abs(value) <= 1.3),
        name
      ).toBe(true)
    }
  })

  test('draws the same swarm on every visit', () => {
    expect(createParticleTargets(300)).toEqual(createParticleTargets(300))
  })

  test('gives the bear two ears of about the same weight above its head', () => {
    const { bear, count } = createParticleTargets(3000)
    let left = 0
    let right = 0
    for (let index = 0; index < count; index += 1) {
      if (bear[index * 3 + 1] < 0.95) continue
      if (bear[index * 3] < 0) left += 1
      else right += 1
    }

    expect(left).toBeGreaterThan(30)
    expect(left / (left + right)).toBeCloseTo(0.5, 1)
  })

  test('sets the blocks of the bear apart, none over another', () => {
    const { bear, size, count } = createParticleTargets(3000)
    const seen = Array.from({ length: count }, (_, index) => index).filter(
      (index) => size[index] > 0
    )
    const nearest = seen.map((index) =>
      Math.min(
        ...seen
          .filter((other) => other !== index)
          .map((other) =>
            Math.hypot(
              bear[index * 3] - bear[other * 3],
              bear[index * 3 + 1] - bear[other * 3 + 1],
              bear[index * 3 + 2] - bear[other * 3 + 2]
            )
          )
      )
    )
    const typical = [...nearest].sort((a, b) => a - b)[nearest.length >> 1]

    expect(seen.length).toBeGreaterThan(700)
    expect(Math.min(...nearest)).toBeGreaterThan(typical * 0.55)
  })

  test('lights the shell from the upper left, in patches of one colour', () => {
    const { bear, color, size, count } = createParticleTargets(3000)
    const brightness = (index: number) =>
      color[index * 3] + color[index * 3 + 1] + color[index * 3 + 2]
    // The shell without the prompt in front of it and the screen behind.
    const shell = Array.from({ length: count }, (_, index) => index).filter(
      (index) => size[index] > 0 && bear[index * 3 + 2] < 0.6
    )
    const mean = (blocks: number[]) =>
      blocks.reduce((sum, index) => sum + brightness(index), 0) / blocks.length
    const lit = shell.filter(
      (index) => bear[index * 3] < -0.3 && bear[index * 3 + 1] > 0.3
    )
    const shaded = shell.filter(
      (index) => bear[index * 3] > 0.3 && bear[index * 3 + 1] < -0.3
    )
    expect(mean(lit)).toBeGreaterThan(mean(shaded) + 0.8)

    // Next to a block lies one of about its own colour.
    let alike = 0
    for (const index of shell) {
      let nearest = index
      let distance = Infinity
      for (const other of shell) {
        if (other === index) continue
        const apart = Math.hypot(
          bear[index * 3] - bear[other * 3],
          bear[index * 3 + 1] - bear[other * 3 + 1],
          bear[index * 3 + 2] - bear[other * 3 + 2]
        )
        if (apart < distance) {
          distance = apart
          nearest = other
        }
      }
      if (Math.abs(brightness(index) - brightness(nearest)) < 0.3) alike += 1
    }
    expect(alike / shell.length).toBeGreaterThan(0.8)
  })

  test('keeps the blocks that the bear does not need unseen inside its head', () => {
    const { bear, size, count } = createParticleTargets(3000)
    let waiting = 0
    for (let index = 0; index < count; index += 1) {
      if (size[index] > 0) continue
      waiting += 1
      expect(Math.abs(bear[index * 3])).toBeLessThanOrEqual(0.5)
      expect(Math.abs(bear[index * 3 + 2])).toBeLessThanOrEqual(0.3)
    }

    expect(waiting).toBeGreaterThan(count / 2)
  })

  test('shows the prompt in white on the left and the cursor in amber on the right', () => {
    const { bear, color, count } = createParticleTargets(3000)
    const sides = { white: [] as number[], amber: [] as number[] }
    for (let index = 0; index < count; index += 1) {
      const [red, , blue] = color.slice(index * 3, index * 3 + 3)
      if (red < 1) continue
      // Amber also lies in the shade of the shell; the cursor is in front.
      if (bear[index * 3 + 2] < 0.6) continue
      sides[blue === 1 ? 'white' : 'amber'].push(bear[index * 3])
    }

    expect(Math.max(...sides.white)).toBeLessThan(0)
    expect(Math.min(...sides.amber)).toBeGreaterThan(0)
  })

  test('dusts only the sides of the bear that face up', () => {
    const count = 3000
    const plain = createParticleTargets(count)
    const dusted = dustBear(createParticleTargets(count), ['0 255 0'])
    let covered = 0
    for (let index = 0; index < count; index += 1) {
      if (dusted.color[index * 3 + 1] !== 1) continue
      if (plain.color[index * 3 + 1] === 1) continue
      covered += 1
      expect(plain.normal[index * 3 + 1]).toBeGreaterThan(0.3)
    }

    expect(covered).toBeGreaterThan(50)
    // The blocks stay where they are: evenly apart.
    expect(dusted.bear).toEqual(plain.bear)
  })
})

describe('formations along the page', () => {
  test('needs no scrolling for a bear on the first screen', () => {
    expect(getRestingScroll(600, 800)).toBe(0)
    expect(getRestingScroll(1600, 800)).toBe(1200)
  })

  const stops = [0, 1000, 1800, 4000]

  test('has every formation whole at its own stop, and no other', () => {
    expect(getForms(stops, 0, 900)).toEqual([1, 0, 0, 0])
    expect(getForms(stops, 1000, 900)).toEqual([0, 1, 0, 0])
    expect(getForms(stops, 1800, 900)).toEqual([0, 0, 1, 0])
    expect(getForms(stops, 4000, 900)).toEqual([0, 0, 0, 1])
  })

  test('bursts half way between two formations', () => {
    for (const scroll of [500, 1400, 2900]) {
      expect(getForms(stops, scroll, 900), String(scroll)).toEqual([0, 0, 0, 0])
    }
  })

  test('stays burst over the plans, however long they are', () => {
    for (const scroll of [2500, 3000, 3400]) {
      expect(getForms(stops, scroll, 900), String(scroll)).toEqual([0, 0, 0, 0])
    }
  })

  test('leaves out the formations that a page lacks', () => {
    expect(getForms([0, null, null, 3000], 0, 900)).toEqual([1, 0, 0, 0])
    expect(getForms([0, null, null, null], 900, 900)).toEqual([0, 0, 0, 0])
  })
})

describe('figure', () => {
  afterEach(() => vi.restoreAllMocks())

  test('sets blocks on the letters only, in even rows', () => {
    // A text whose left half is ink.
    const width = 40
    const height = 20
    const data = new Uint8ClampedArray(width * height * 4)
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      data[pixel * 4 + 3] = pixel % width < width / 2 ? 255 : 0
    }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      measureText: () => ({
        width,
        actualBoundingBoxAscent: height,
        actualBoundingBoxDescent: 0,
      }),
      fillText: () => {},
      getImageData: () => ({ data }),
    } as unknown as CanvasRenderingContext2D)

    const figure = createFigure('-80%', 'Inter', 200)
    const places = figure?.places ?? new Float32Array(0)
    expect(figure?.aspect).toBe(2)
    expect(places).toHaveLength(800)
    const rows = new Map<number, number[]>()
    for (let index = 0; index < 200; index += 1) {
      const [x, y, , size] = places.slice(index * 4, index * 4 + 4)
      expect(x).toBeLessThan(0)
      expect(Math.abs(y)).toBeLessThanOrEqual(0.5)
      // A block without a size waits where another one stands.
      if (size === 0) continue
      const row = rows.get(y)
      if (row) row.push(x)
      else rows.set(y, [x])
    }

    const written = [...rows.values()].flat()
    expect(written.length).toBeGreaterThan(120)
    expect(written.length).toBeLessThan(200)
    // Along a row every block is as far from the next as in any other row.
    const steps = [...rows.values()].flatMap((row) =>
      row.slice(1).map((x, index) => x - row[index])
    )
    expect(Math.max(...steps)).toBeCloseTo(Math.min(...steps), 5)
  })

  test('is left out when there is no text or no canvas', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    expect(createFigure('-80%', 'Inter', 200)).toBeNull()
  })
})

describe('pointer trail', () => {
  function read(trail: PointerTrail) {
    const places = new Float32Array(TRAIL_LENGTH * 3)
    const speeds = new Float32Array(TRAIL_LENGTH * 2)
    trail.write(places, speeds)
    return { places, speeds }
  }

  test('puts the newest point first and points along the movement', () => {
    const trail = new PointerTrail()
    trail.move(0, 0, 0.016)
    trail.move(0.1, 0, 0.1)
    const { places, speeds } = read(trail)

    expect(places[0]).toBeCloseTo(0.1)
    expect(places[2]).toBe(1)
    expect(speeds[0]).toBeCloseTo(1)
    expect(speeds[1]).toBe(0)
  })

  test('keeps acting under a resting pointer and ends after it leaves', () => {
    const trail = new PointerTrail()
    trail.move(0, 0, 0.016)
    trail.move(0.1, 0, 0.1)
    trail.advance(10)
    expect(read(trail).places[2]).toBeGreaterThan(0.5)

    trail.leave()
    trail.advance(10)
    expect(read(trail).places.every((value) => value === 0)).toBe(true)
  })

  test('never holds more points than the shader reads', () => {
    const trail = new PointerTrail()
    for (let step = 0; step < 50; step += 1) trail.move(step * 0.1, 0, 0.016)

    expect(() => read(trail)).not.toThrow()
  })

  test('limits the push of a very fast movement', () => {
    const trail = new PointerTrail()
    trail.move(-1, 0, 0.016)
    trail.move(1, 0, 0.001)

    expect(read(trail).speeds[0]).toBeCloseTo(3)
  })
})
