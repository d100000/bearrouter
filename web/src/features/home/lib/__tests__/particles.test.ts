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
import { describe, expect, test } from 'vitest'

import {
  createParticleTargets,
  getScreenOffset,
  getStage,
} from '../particle-targets'
import { PointerTrail, TRAIL_LENGTH } from '../pointer-trail'

describe('particle targets', () => {
  test('gives every particle a finite place near each formation', () => {
    const targets = createParticleTargets(1200)

    for (const [name, values, size] of [
      ['brain', targets.brain, 3],
      ['bulb', targets.bulb, 3],
      ['field', targets.field, 3],
      ['random', targets.random, 4],
    ] as const) {
      expect(values, name).toHaveLength(1200 * size)
      expect(
        values.every((value) => Math.abs(value) <= 1.6),
        name
      ).toBe(true)
    }
  })

  test('draws the same swarm on every visit', () => {
    expect(createParticleTargets(300)).toEqual(createParticleTargets(300))
  })

  test('gives the brain two sides of about the same weight', () => {
    const { brain, count } = createParticleTargets(2000)
    let left = 0
    for (let index = 0; index < count; index += 1) {
      if (brain[index * 3] < 0) left += 1
    }

    expect(left / count).toBeCloseTo(0.5, 1)
  })
})

describe('formation on the page', () => {
  test('sits on its box at the top of the page even when the box is low', () => {
    expect(getScreenOffset(600, 0, 800)).toBe(200)
  })

  test('sits in the middle once a box further down has been scrolled there', () => {
    expect(getScreenOffset(1600, 1200, 800)).toBe(0)
  })
})

describe('stage of the home page', () => {
  const stops = { opening: 0, bulb: 900, closing: 3600 }

  test('starts as a whole brain', () => {
    expect(getStage(stops, 0, 900)).toEqual({
      brain: 1,
      bulb: 0,
      visible: 1,
      closing: false,
    })
  })

  test('turns the brain straight into the bulb, without coming apart', () => {
    const between = getStage(stops, 450, 900)
    expect(between.brain).toBe(1)
    expect(between.bulb).toBeGreaterThan(0)
    expect(between.bulb).toBeLessThan(1)
    expect(getStage(stops, 900, 900)).toMatchObject({ bulb: 1, visible: 1 })
  })

  test('is gone where the page is only text', () => {
    for (const scroll of [1650, 2250, 2900]) {
      expect(getStage(stops, scroll, 900).visible, String(scroll)).toBe(0)
    }
  })

  test('gathers the brain again at the end of the page', () => {
    expect(getStage(stops, 3600, 900)).toEqual({
      brain: 1,
      bulb: 0,
      visible: 1,
      closing: true,
    })
  })

  test('lets the brain leave on its own when there is no bulb', () => {
    const alone = { opening: 0, bulb: null, closing: null }
    expect(getStage(alone, 0, 900)).toMatchObject({ brain: 1, visible: 1 })
    expect(getStage(alone, 900, 900)).toMatchObject({ brain: 0, visible: 0 })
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
