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

import { fitPixelRatio } from '../particle-renderer'
import { createQuietMap, readTextBoxes } from '../quiet-map'

/** How quiet the page is at a pixel, from 0 to 255. */
function quietAt(map: ReturnType<typeof createQuietMap>, x: number, y: number) {
  return map.data[
    Math.floor(y / map.cell) * map.width + Math.floor(x / map.cell)
  ]
}

describe('quiet map', () => {
  const heading = { left: 320, top: 640, right: 860, bottom: 720 }

  test('keeps the blocks off a line of text and lets them back in away from it', () => {
    const map = createQuietMap([heading], 1920, 5400)

    expect(quietAt(map, 600, 680)).toBe(255)
    // Just beside the letters, where a block would still overlap them.
    expect(quietAt(map, 868, 680)).toBe(255)
    expect(quietAt(map, 1100, 680)).toBe(0)
    expect(quietAt(map, 600, 900)).toBe(0)
  })

  test('fades between the text and the open page instead of cutting off', () => {
    const map = createQuietMap([heading], 1920, 5400)
    const rim = quietAt(map, 890, 680)

    expect(rim).toBeGreaterThan(0)
    expect(rim).toBeLessThan(255)
  })

  test('leaves a page without text to the blocks', () => {
    const map = createQuietMap([], 1920, 5400)

    expect(map.data.every((quiet) => quiet === 0)).toBe(true)
  })

  test('covers text at the edges of the page', () => {
    const map = createQuietMap(
      [{ left: -40, top: 5380, right: 1960, bottom: 5440 }],
      1920,
      5400
    )

    expect(quietAt(map, 4, 5396)).toBe(255)
    expect(quietAt(map, 1916, 5396)).toBe(255)
  })

  test('covers a very long page with larger cells instead of more rows', () => {
    const map = createQuietMap([heading], 1920, 80_000)

    expect(map.height).toBeLessThanOrEqual(2048)
    expect(map.height * map.cell).toBeGreaterThanOrEqual(80_000)
    expect(quietAt(map, 600, 680)).toBe(255)
  })
})

describe('pixels of a frame', () => {
  test.each([
    {
      name: 'a laptop screen',
      width: 1440,
      height: 900,
      sharpest: 1.25,
      ratio: 1.25,
    },
    {
      name: 'a 1080p screen',
      width: 1920,
      height: 1080,
      sharpest: 1,
      ratio: 1,
    },
  ])('keeps $name as sharp as it was', (screen) => {
    expect(fitPixelRatio(screen.width, screen.height, screen.sharpest)).toBe(
      screen.ratio
    )
  })

  test('draws a large window softer rather than with more pixels', () => {
    const ratio = fitPixelRatio(2560, 1440, 1.25)

    expect(ratio).toBeLessThan(1)
    expect(2560 * 1440 * ratio * ratio).toBeCloseTo(2_600_000, -3)
  })

  test('stops short of a blurred picture on a very large window', () => {
    expect(fitPixelRatio(3840, 2160, 1)).toBe(0.75)
  })
})

describe('text of a page', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    document.body.replaceChildren()
  })

  /** Lets every text take the box that its element names. */
  function layOut() {
    Range.prototype.getClientRects = vi.fn(function (this: Range) {
      const box = this.startContainer.parentElement?.dataset.box
      if (!box) return []
      const [left, top, width, height] = box.split(' ').map(Number)
      return [new DOMRect(left, top, width, height)]
    }) as unknown as Range['getClientRects']
  }

  test('finds the lines of text where they lie on the page, not on the screen', () => {
    layOut()
    document.body.innerHTML =
      '<main><h2 data-box="100 40 300 60">Plans</h2><p data-box="100 120 500 20">A fixed price.</p></main>'
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(900)

    expect(readTextBoxes(document.body, null)).toEqual([
      { left: 100, top: 940, right: 400, bottom: 1000 },
      { left: 100, top: 1020, right: 600, bottom: 1040 },
    ])
  })

  test('leaves out the figure that the blocks write and text nobody sees', () => {
    layOut()
    document.body.innerHTML =
      '<main><p id="figure" data-box="600 200 400 160">-72%</p><span data-box="0 0 1 1">For screen readers</span><p data-box="100 400 200 20">Seen</p></main>'

    const boxes = readTextBoxes(
      document.body,
      document.querySelector('#figure')
    )

    expect(boxes).toEqual([{ left: 100, top: 400, right: 300, bottom: 420 }])
  })
})
