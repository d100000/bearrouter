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
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { HolidayStage } from '../lib/stage'
import { HolidayTargets } from '../lib/targets'

/** What was done to each canvas, by the name of the context method. */
const drawn = new WeakMap<HTMLCanvasElement, string[]>()

/** A context that takes every call and remembers its name: jsdom has none. */
function createContext(calls: string[]): CanvasRenderingContext2D {
  const context: CanvasRenderingContext2D = new Proxy(
    {} as CanvasRenderingContext2D,
    {
      get: (_target, name) => () => {
        calls.push(String(name))
        return context
      },
      set: () => true,
    }
  )
  return context
}

/** The layer over a page of 800 by 600 pixels, with a theme running on it. */
function startStage(falling: boolean) {
  const canvas = document.createElement('canvas')
  canvas.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 800, height: 600 }) as DOMRect
  const stage = new HolidayStage(canvas, {
    theme: 'newyear',
    amount: 'normal',
    falling,
    targets: new HolidayTargets(),
  })
  const calls = () => drawn.get(canvas) ?? []
  return {
    stage,
    /** How often the whole layer was wiped to be drawn again. */
    redrawn: () => calls().filter((name) => name === 'clearRect').length,
    /** Anything done to the layer after it was set up. */
    touched: () => calls().filter((name) => name !== 'setTransform').length,
  }
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  })
  // The test setup asks for less motion; these visitors have not.
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }))
  // jsdom draws nothing: no shapes, no contexts.
  vi.stubGlobal(
    'Path2D',
    class {
      constructor() {
        return new Proxy(this, { get: () => () => undefined })
      }
    }
  )
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(
    function getContext(this: HTMLCanvasElement) {
      const calls = drawn.get(this) ?? []
      drawn.set(this, calls)
      return createContext(calls)
    } as unknown as HTMLCanvasElement['getContext']
  )
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('what falls is drawn again about 30 times a second, not on every frame of the screen', () => {
  const layer = startStage(true)

  vi.advanceTimersByTime(1000)

  expect(layer.redrawn()).toBeGreaterThanOrEqual(28)
  expect(layer.redrawn()).toBeLessThanOrEqual(32)
  layer.stage.dispose()
})

test('a theme with nothing to fall leaves the layer over the page alone', () => {
  const layer = startStage(false)

  vi.advanceTimersByTime(1000)

  expect(layer.touched()).toBe(0)
  layer.stage.dispose()
})

test('a stage that was put away draws nothing more', () => {
  const layer = startStage(true)
  vi.advanceTimersByTime(200)
  layer.stage.dispose()
  const before = layer.redrawn()

  vi.advanceTimersByTime(1000)

  expect(layer.redrawn()).toBe(before)
})
