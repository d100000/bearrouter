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
import { smoothstep } from './drawing'

/** The elements of a page on which things gather. */
export type PileKind = 'text' | 'pill' | 'box' | 'line'

/** An edge that can hold something, in pixels of its element. */
export type Ledge = {
  x: number
  /** Height of the edge at every pixel, from the top of the element. */
  ys: number[]
  /** Free pixels above it. */
  room: number
}

/** Smooth bumps along an edge, from 0 to 1. */
export function getBump(x: number, seed: number): number {
  return (
    0.5 +
    0.24 * Math.sin(x / 37 + seed) +
    0.16 * Math.sin(x / 13.7 + seed * 2.3) +
    0.1 * Math.sin(x / 5.3 + seed * 4.1)
  )
}

/** How much each pixel of an edge can hold, from 0 to 1, thinner at the ends. */
export function getLedgeShape(
  count: number,
  taper: number,
  seed: number
): Float32Array {
  return Float32Array.from({ length: count }, (_, i) => {
    const end = smoothstep(0, taper, Math.min(i, count - 1 - i) + 0.5)
    return end * (0.55 + 0.45 * getBump(i, seed))
  })
}

/** The upper edge of a box with round corners, without its steep ends. */
export function getBoxLedge(width: number, radius: number): Ledge {
  const start = Math.round(radius * 0.3)
  const ys: number[] = []
  for (let x = start; x < width - start; x += 1) {
    const inset = Math.max(0, radius - x, radius - (width - x))
    ys.push(radius - Math.sqrt(Math.max(0, radius * radius - inset * inset)))
  }
  return { x: start, ys, room: Infinity }
}

/**
 * Finds the upper edges in a picture of a text: every stroke with clear space
 * above it. Strokes inside a letter stay bare, so the text stays easy to read.
 *
 * @param isFilled Whether a pixel belongs to a letter.
 * @param clearance Free pixels a stroke needs above it.
 */
export function findTextLedges(
  isFilled: (x: number, y: number) => boolean,
  width: number,
  height: number,
  clearance: number
): Ledge[] {
  const ledges: Ledge[] = []
  let open: Ledge[] = []
  for (let x = 0; x < width; x += 1) {
    const next: Ledge[] = []
    let gap = Infinity
    for (let y = 0; y < height; y += 1) {
      if (!isFilled(x, y)) {
        gap += 1
        continue
      }
      if (gap >= clearance) {
        // The same stroke goes on when it hardly moved since the last column.
        let ledge = open.find(
          (item) =>
            Math.abs((item.ys.at(-1) ?? 0) - y) <= 1.6 && !next.includes(item)
        )
        if (!ledge) {
          ledge = { x, ys: [], room: Infinity }
          ledges.push(ledge)
        }
        ledge.ys.push(y)
        ledge.room = Math.min(ledge.room, gap)
        next.push(ledge)
      }
      gap = 0
    }
    open = next
  }
  return ledges.filter((ledge) => ledge.ys.length >= 9)
}

/** The upper edges of the letters of an element, as the browser placed them. */
export function getTextLedges(element: HTMLElement): Ledge[] {
  const width = Math.ceil(element.offsetWidth)
  const height = Math.ceil(element.offsetHeight)
  const picture = document.createElement('canvas')
  const context = picture.getContext('2d', { willReadFrequently: true })
  if (!context) return []
  picture.width = width
  picture.height = height

  const origin = element.getBoundingClientRect()
  const range = document.createRange()
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT)
  let fontSize = 0
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? ''
    const parent = node.parentElement
    if (!text.trim() || !parent) continue
    const style = getComputedStyle(parent)
    fontSize = Math.max(fontSize, Number.parseFloat(style.fontSize))
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    for (let i = 0; i < text.length; i += 1) {
      if (!text[i].trim()) continue
      range.setStart(node, i)
      range.setEnd(node, i + 1)
      const box = range.getBoundingClientRect()
      const metrics = context.measureText(text[i])
      const ascent = metrics.fontBoundingBoxAscent
      const spare = (box.height - ascent - metrics.fontBoundingBoxDescent) / 2
      context.fillText(
        text[i],
        box.left - origin.left,
        box.top - origin.top + spare + ascent
      )
    }
  }
  if (fontSize === 0) return []
  const { data } = context.getImageData(0, 0, width, height)
  return findTextLedges(
    (x, y) => data[(y * width + x) * 4 + 3] > 110,
    width,
    height,
    Math.max(9, fontSize * 0.2)
  )
}
