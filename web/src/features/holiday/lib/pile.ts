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
import { clamp, fitCanvas, pick, TAU, UPRIGHT, type ShapeName } from './drawing'
import type { FallingPiece, LoosePiece } from './fall'
import {
  getBoxLedge,
  getBump,
  getLedgeShape,
  getTextLedges,
  type Ledge,
  type PileKind,
} from './ledges'
import { drawGrass, drawLamps, drawPieces, drawSnow } from './pile-art'
import type { HolidayTheme } from './themes'

type LyingPiece = {
  x: number
  lift: number
  size: number
  turn: number
  flat: number
  shape: ShapeName
  color: string
}

export type PileLedge = Ledge & {
  seed: number
  /** How much a pixel can hold relative to the others, from 0 to 1. */
  shape: Float32Array
  most: Float32Array
  depth: Float32Array
  pieces: LyingPiece[]
  pieceSize: number
}

/** Room of the canvas beside and above its element. */
const SIDE = 18
const ABOVE = 46
/** Highest layer on a box, in pixels. */
const HIGHEST = 15
const SHARE_OF_HIGHEST = { text: 0, pill: 0.72, box: 1, line: 0.8 }
const HIGHEST_ON_TEXT = 8
/** Pixels the pointer clears to each side. */
const BRUSH = 22
/** The flames move this often, not on every frame. */
const FLICKER_SECONDS = 0.09

/** What has gathered on one element of the page. */
export class Pile {
  /** Whether it is on the screen, updated by `place`. */
  near = false
  private left = 0
  private top = 0
  private width = 0
  private height = 0
  private key = ''
  private ledges: PileLedge[] = []
  private context: CanvasRenderingContext2D | null = null
  private dirty = false
  private lit = 0

  constructor(
    private readonly canvas: HTMLCanvasElement,
    readonly element: HTMLElement,
    readonly kind: PileKind,
    private readonly theme: HolidayTheme
  ) {}

  /**
   * Reads where the element is, relative to the falling layer, and starts
   * again when its size or its text changed.
   *
   * @param share How much lies there from the start, from 0 to 1.
   */
  place(layer: DOMRect, share: number) {
    const width = this.element.offsetWidth
    const height = this.element.offsetHeight
    if (width === 0 || height === 0) {
      this.near = false
      return
    }
    const box = this.element.getBoundingClientRect()
    this.left = box.left - layer.left
    this.top = box.top - layer.top
    this.near = this.top < layer.height + 80 && this.top + height > -80
    const text = this.kind === 'text' ? this.element.textContent : ''
    const key = `${width}x${height} ${text}`
    if (key === this.key || !this.near) return
    this.key = key
    this.width = width
    this.height = height
    this.build()
    this.fill(share)
  }

  /** Measures again, after the web font replaced the first one. */
  forget() {
    this.key = ''
  }

  /** What gathers without anything seen to land. */
  settle(seconds: number, rate: number) {
    if (!this.near) return
    for (const ledge of this.ledges) {
      const due = ledge.ys.length * rate * seconds
      const count = Math.floor(due) + (Math.random() < due % 1 ? 1 : 0)
      for (let n = 0; n < count; n += 1) {
        this.add(ledge, Math.floor(Math.random() * ledge.ys.length), 0.7)
      }
    }
  }

  /** Whether a falling piece came down here since the last frame. */
  catches(piece: FallingPiece, before: number): boolean {
    if (!this.near) return false
    const x = piece.x - this.left
    if (x < 0 || x >= this.width) return false
    for (const ledge of this.ledges) {
      const column = Math.floor(x - ledge.x)
      if (column < 0 || column >= ledge.ys.length) continue
      const surface = this.top + ledge.ys[column] - ledge.depth[column]
      const holds = Math.random() < (this.kind === 'text' ? 0.6 : 0.9)
      if (before <= surface && piece.y >= surface && holds) {
        this.add(ledge, column, 0.5 + piece.size * 0.28)
        return true
      }
    }
    return false
  }

  /** The pointer brushes over the edge, in pixels of the falling layer. */
  sweep(
    pointer: { x: number; y: number; speedX: number; speedY: number },
    drop: (piece: LoosePiece) => void
  ) {
    if (!this.near) return
    const x = pointer.x - this.left
    const y = pointer.y - this.top
    for (const ledge of this.ledges) {
      const middle = Math.round(x - ledge.x)
      const last = ledge.ys.length - 1
      if (middle < -BRUSH || middle > last + BRUSH) continue
      const at = clamp(middle, 0, last)
      const edge = ledge.ys[at]
      if (y > edge + 16 || y < edge - ledge.depth[at] - 18) continue
      const from = Math.max(0, middle - BRUSH)
      const to = Math.min(last, middle + BRUSH)
      this.brush(ledge, from, to, 0.5, pointer, drop)
    }
  }

  /** Shakes nearly everything off. */
  shake(drop: (piece: LoosePiece) => void) {
    const still = { speedX: 0, speedY: 0 }
    for (const ledge of this.ledges) {
      this.brush(ledge, 0, ledge.ys.length - 1, 0.92, still, drop)
    }
  }

  draw(time: number) {
    const context = this.context
    if (!this.near || !context) return
    const { pile } = this.theme
    const lamps = pile.kind === 'lamps' && this.kind !== 'text'
    const flickers = lamps && time - this.lit > FLICKER_SECONDS
    if (!this.dirty && !flickers) return
    this.dirty = false
    this.lit = time
    context.clearRect(0, 0, this.width + SIDE * 2, ABOVE + this.height)
    for (const ledge of this.ledges) {
      context.save()
      context.translate(SIDE + ledge.x, ABOVE)
      if (pile.kind === 'snow') drawSnow(context, ledge, this.kind)
      else if (pile.kind === 'grass') {
        drawGrass(context, ledge, this.kind, pile)
      } else drawPieces(context, ledge)
      if (lamps) drawLamps(context, ledge, this.kind, time)
      context.restore()
    }
  }

  private build() {
    const { canvas, element, kind, width, height } = this
    const below = kind === 'text' ? height : Math.min(height, 40)
    this.context = fitCanvas(canvas, width + SIDE * 2, ABOVE + below)
    canvas.style.width = `${width + SIDE * 2}px`
    canvas.style.height = `${ABOVE + below}px`
    canvas.style.left = `${-SIDE - element.clientLeft}px`
    canvas.style.top = `${-ABOVE - element.clientTop}px`

    let radius = 0
    if (kind === 'pill' || kind === 'box') {
      const style = getComputedStyle(element).borderTopLeftRadius
      radius = Math.min(Number.parseFloat(style) || 0, height / 2)
    }
    const ledges =
      kind === 'text' ? getTextLedges(element) : [getBoxLedge(width, radius)]
    const taper = kind === 'text' ? 5 : Math.max(12, radius * 0.9)
    this.ledges = ledges.map((ledge, index) =>
      this.prepare(ledge, taper, (width % 11) + index)
    )
  }

  private prepare(ledge: Ledge, taper: number, seed: number): PileLedge {
    const { pile } = this.theme
    const highest =
      this.kind === 'text'
        ? Math.min(HIGHEST_ON_TEXT, ledge.room * 0.34)
        : HIGHEST * SHARE_OF_HIGHEST[this.kind]
    // Pieces lie loosely, so the same amount stands higher.
    const loose = pile.kind === 'snow' || pile.kind === 'grass' ? 1 : 1.35
    const shape = getLedgeShape(ledge.ys.length, taper, seed)
    return {
      ...ledge,
      seed,
      shape,
      most: shape.map((part) => part * highest * loose),
      depth: new Float32Array(ledge.ys.length),
      pieces: [],
      pieceSize:
        this.kind === 'text' ? Math.min(3.4, pile.size * 0.55) : pile.size,
    }
  }

  private fill(share: number) {
    this.dirty = true
    for (const ledge of this.ledges) {
      if (this.isLayer()) {
        for (let i = 0; i < ledge.depth.length; i += 1) {
          const bump = 0.82 + 0.18 * getBump(i * 1.7, ledge.seed + 5)
          ledge.depth[i] = ledge.most[i] * share * bump
        }
        continue
      }
      const area = ledge.most.reduce((sum, most) => sum + most, 0)
      const whole = area / (ledge.pieceSize * ledge.pieceSize * 0.52)
      const wanted = Math.round(whole * share)
      let tries = wanted * 3
      while (tries > 0 && ledge.pieces.length < wanted) {
        this.add(ledge, Math.floor(Math.random() * ledge.ys.length), 0)
        tries -= 1
      }
    }
  }

  /** Snow and grass are one layer; everything else is made of pieces. */
  private isLayer(): boolean {
    const { kind } = this.theme.pile
    return kind === 'snow' || kind === 'grass'
  }

  /** One more flake or petal at a column. */
  private add(ledge: PileLedge, column: number, amount: number) {
    const last = ledge.ys.length - 1
    const { pile } = this.theme
    if (this.isLayer()) {
      const reach = pile.kind === 'grass' ? 14 : 6
      const to = Math.min(last, column + reach * 2)
      for (let i = Math.max(0, column - reach * 2); i <= to; i += 1) {
        const room = 1 - ledge.depth[i] / (ledge.most[i] || 1)
        if (room <= 0) continue
        const spread = Math.exp(-(((i - column) / reach) ** 2))
        ledge.depth[i] += amount * spread * Math.min(1, room * 1.6)
      }
      this.dirty = true
      return
    }
    if (ledge.depth[column] >= ledge.most[column]) return
    if (ledge.pieces.length > ledge.ys.length) return
    const size = ledge.pieceSize * (0.75 + Math.random() * 0.5)
    const shape = pick(pile.shapes, Math.random())
    // A lantern or a rice dumpling stands on the edge; a petal lies anyhow.
    const stands = UPRIGHT.has(shape)
    ledge.pieces.push({
      x: column,
      lift: ledge.depth[column] + size * (stands ? 0.8 : 0.36),
      size,
      turn: stands ? (Math.random() - 0.5) * 0.5 : Math.random() * TAU,
      flat: stands ? 1 : 0.6 + Math.random() * 0.4,
      shape,
      color: pick(pile.colors, Math.random()),
    })
    const reach = Math.round(size * 0.75)
    const to = Math.min(last, column + reach)
    for (let i = Math.max(0, column - reach); i <= to; i += 1) {
      ledge.depth[i] += size * 0.42 * (1 - Math.abs(i - column) / (reach + 1))
    }
    this.dirty = true
  }

  /** Takes a share of what lies between two columns off the edge. */
  private brush(
    ledge: PileLedge,
    from: number,
    to: number,
    share: number,
    push: { speedX: number; speedY: number },
    drop: (piece: LoosePiece) => void
  ) {
    const { kind } = this.theme.pile
    // Grass grows there.
    if (kind === 'grass') return
    const left = this.left + ledge.x
    if (kind === 'snow') {
      for (let i = from; i <= to; i += 1) {
        const lost = ledge.depth[i] * share
        if (lost > 0.5 && Math.random() < 0.16) {
          drop({
            x: left + i,
            y: this.top + ledge.ys[i] - ledge.depth[i],
            speedX: push.speedX * 0.25 + (Math.random() - 0.5) * 60,
            speedY: push.speedY * 0.12 - 30 - Math.random() * 70,
            shape: 'dot',
            color: '#eef4fd',
            size: 1.2 + Math.random() * 1.8,
          })
        }
        ledge.depth[i] -= lost
      }
      this.dirty = true
      return
    }
    const kept: LyingPiece[] = []
    for (const piece of ledge.pieces) {
      if (piece.x < from || piece.x > to || Math.random() > share) {
        kept.push(piece)
        continue
      }
      drop({
        x: left + piece.x,
        y: this.top + ledge.ys[piece.x] - piece.lift,
        speedX: push.speedX * 0.3 + (Math.random() - 0.5) * 80,
        speedY: push.speedY * 0.15 - 50 - Math.random() * 90,
        shape: piece.shape,
        color: piece.color,
        size: piece.size,
      })
    }
    if (kept.length === ledge.pieces.length) return
    ledge.pieces = kept
    for (let i = from; i <= to; i += 1) ledge.depth[i] *= 1 - share
    this.dirty = true
  }
}
