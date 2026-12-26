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
/** A line of text, in pixels from the top left of the page. */
export type TextBox = {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * Where a page has text, as a coarse picture of the whole page: 255 on the
 * text, 0 well away from it, soft in between. Rows run down the page.
 */
export type QuietMap = {
  width: number
  height: number
  /** Pixels of the page that one cell covers, each way. */
  cell: number
  data: Uint8Array
}

/** Coarse is enough: the blocks are larger than a cell. */
const CELL_PIXELS = 16
/** A longer page gets larger cells instead of more rows. */
const MAX_ROWS = 2048
/** Around a text the blocks are gone up to the first distance and back at the
 * second: the largest of them are about this wide. */
const CLEAR_PIXELS = 12
const REACH_PIXELS = 56

/** The lines of all text inside an element, except in one part of it. */
export function readTextBoxes(
  root: HTMLElement,
  except: Element | null
): TextBox[] {
  const boxes: TextBox[] = []
  const range = document.createRange()
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent?.trim() || except?.contains(node)) continue
    range.selectNodeContents(node)
    for (const rect of range.getClientRects()) {
      // Text for screen readers only takes a pixel.
      if (rect.width < 2 || rect.height < 2) continue
      boxes.push({
        left: rect.left + window.scrollX,
        top: rect.top + window.scrollY,
        right: rect.right + window.scrollX,
        bottom: rect.bottom + window.scrollY,
      })
    }
  }
  return boxes
}

/** Marks the text of a page and a soft rim around it. */
export function createQuietMap(
  boxes: TextBox[],
  pageWidth: number,
  pageHeight: number
): QuietMap {
  const cell = Math.max(CELL_PIXELS, pageHeight / MAX_ROWS)
  const width = Math.max(1, Math.ceil(pageWidth / cell))
  const height = Math.max(1, Math.ceil(pageHeight / cell))
  const data = new Uint8Array(width * height)
  for (const box of boxes) {
    const fromColumn = Math.max(0, Math.floor((box.left - REACH_PIXELS) / cell))
    const toColumn = Math.min(
      width,
      Math.ceil((box.right + REACH_PIXELS) / cell)
    )
    const fromRow = Math.max(0, Math.floor((box.top - REACH_PIXELS) / cell))
    const toRow = Math.min(
      height,
      Math.ceil((box.bottom + REACH_PIXELS) / cell)
    )
    for (let row = fromRow; row < toRow; row += 1) {
      const y = (row + 0.5) * cell
      const beyondY = Math.max(box.top - y, 0, y - box.bottom)
      for (let column = fromColumn; column < toColumn; column += 1) {
        const x = (column + 0.5) * cell
        const beyondX = Math.max(box.left - x, 0, x - box.right)
        const away = Math.hypot(beyondX, beyondY)
        const part = Math.min(
          1,
          Math.max(0, (REACH_PIXELS - away) / (REACH_PIXELS - CLEAR_PIXELS))
        )
        const quiet = Math.round(part * part * (3 - 2 * part) * 255)
        const place = row * width + column
        if (quiet > data[place]) data[place] = quiet
      }
    }
  }
  return { width, height, cell, data }
}
