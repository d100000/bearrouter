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
import {
  clamp,
  drawShape,
  fitCanvas,
  getSoftDisc,
  mix,
  pick,
  TAU,
  UPRIGHT,
  type ShapeName,
} from './drawing'
import type { HolidayTheme } from './themes'

/** Something that drifts over the page. */
export type FallingPiece = {
  x: number
  y: number
  /** 0 is far away, 1 is close. */
  near: number
  size: number
  speed: number
  color: string
  alpha: number
  /** Null for a plain round flake. */
  shape: ShapeName | null
  /** The nearest are out of focus. */
  blurred: boolean
  turn: number
  spin: number
  phase: number
  sway: number
  drift: number
}

/** Something swept off an edge. */
export type LoosePiece = {
  x: number
  y: number
  speedX: number
  speedY: number
  shape: ShapeName
  color: string
  size: number
}

type Loose = LoosePiece & { turn: number; spin: number; life: number }

type Spark = {
  x: number
  y: number
  speedX: number
  speedY: number
  life: number
  whole: number
  color: string
}

/** A cloud of thrown powder: it spreads, slows down and thins out. */
type Puff = Spark & { size: number }

type Flyer = {
  x: number
  y: number
  speed: number
  size: number
  phase: number
}

/** What crosses the page now and then, with the beat of its wings. */
const FLYERS = {
  bats: { shape: 'bat', color: '#6d3ccf', beat: 11 },
  magpies: { shape: 'magpie', color: '#b9c8ff', beat: 7 },
} as const

/** Pieces for each square pixel at the normal amount. */
const DENSITY = 1.5e-4
const MAX_LOOSE = 420
const MAX_FLYERS = 5
const MAX_PUFFS = 90
const EDGE = 20

/** What drifts over the page, and what falls after the pointer swept it. */
export class Fall {
  private pieces: FallingPiece[] = []
  private loose: Loose[] = []
  private sparks: Spark[] = []
  private puffs: Puff[] = []
  private flyers: Flyer[] = []
  private context: CanvasRenderingContext2D | null = null
  private width = 0
  private height = 0
  private wind = 0
  private time = 0
  private untilSpecial = 0.6
  /** Nothing is on the canvas, so it is left alone until something is. */
  private blank = true

  /** @param amount 1 is normal; with 0 only swept pieces fall. */
  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly theme: HolidayTheme,
    private readonly amount: number
  ) {}

  resize(width: number, height: number) {
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    this.context = fitCanvas(this.canvas, width, height)
    this.blank = true
    const count = Math.round(width * height * DENSITY * this.amount)
    this.pieces = Array.from({ length: count }, () => this.create(true))
  }

  /** Fewer pieces for a machine that cannot keep up. */
  thin() {
    this.pieces.length = Math.round(this.pieces.length * 0.7)
  }

  /** The pointer moves the air. */
  blow(speed: number) {
    this.wind = clamp(this.wind + speed * 0.05, -170, 170)
  }

  drop(piece: LoosePiece) {
    if (this.loose.length > MAX_LOOSE) return
    this.loose.push({
      ...piece,
      turn: Math.random() * TAU,
      spin: (Math.random() - 0.5) * 7,
      life: 1.5,
    })
  }

  /**
   * @param land Tells whether a piece that was at the given height before
   *   has come down on an edge.
   */
  step(
    seconds: number,
    land: (piece: FallingPiece, before: number) => boolean
  ) {
    this.time += seconds
    this.wind *= Math.exp(-seconds * 1.6)
    for (const [index, piece] of this.pieces.entries()) {
      const before = piece.y
      const pushed = this.wind * (0.25 + piece.near)
      piece.drift += (pushed - piece.drift) * Math.min(1, seconds * 3)
      piece.x +=
        (Math.sin(this.time * 0.8 + piece.phase) * piece.sway + piece.drift) *
        seconds
      piece.y += piece.speed * seconds
      piece.turn += piece.spin * seconds
      const aside = piece.x < -60 || piece.x > this.width + 60
      const past =
        piece.speed > 0 ? piece.y > this.height + EDGE : piece.y < -EDGE
      if (aside) this.pieces[index] = this.create(true)
      else if (past || (piece.near > 0.25 && land(piece, before))) {
        this.pieces[index] = this.create(false)
      }
    }
    for (const piece of this.loose) {
      piece.life -= seconds
      piece.speedY += 420 * seconds
      piece.speedX *= Math.exp(-seconds * 1.5)
      piece.x += piece.speedX * seconds
      piece.y += piece.speedY * seconds
      piece.turn += piece.spin * seconds
    }
    this.loose = this.loose.filter(
      (piece) => piece.life > 0 && piece.y < this.height + EDGE
    )
    if (this.amount === 0) return
    this.untilSpecial -= seconds
    const { special } = this.theme.fall
    if (special === 'fireworks') this.stepFireworks(seconds)
    else if (special === 'powder') this.stepPowder(seconds)
    else if (special) this.stepFlyers(seconds)
  }

  draw() {
    const context = this.context
    if (!context) return
    const empty =
      this.pieces.length === 0 &&
      this.loose.length === 0 &&
      this.sparks.length === 0 &&
      this.puffs.length === 0 &&
      this.flyers.length === 0
    // Touching a canvas as large as the window costs a whole layer, also when
    // nothing is drawn: an empty one is cleared once and then left alone.
    if (empty && this.blank) return
    this.blank = empty
    context.clearRect(0, 0, this.width, this.height)
    for (const piece of this.pieces) this.drawPiece(context, piece)
    for (const piece of this.loose) {
      context.globalAlpha = Math.min(1, piece.life * 1.6)
      context.save()
      context.translate(piece.x, piece.y)
      context.rotate(piece.turn)
      drawShape(context, piece.shape, piece.size, piece.color)
      context.restore()
    }
    for (const spark of this.sparks) {
      const left = spark.life / spark.whole
      context.fillStyle = spark.color
      context.globalAlpha = left * 0.9
      context.beginPath()
      context.arc(spark.x, spark.y, 0.8 + 1.4 * left, 0, TAU)
      context.fill()
      context.globalAlpha = left * 0.22
      context.beginPath()
      context.arc(spark.x, spark.y, 2 + 3.4 * left, 0, TAU)
      context.fill()
    }
    for (const puff of this.puffs) {
      const left = puff.life / puff.whole
      const reach = puff.size * (2.4 - 1.4 * left)
      context.globalAlpha = 0.42 * left
      context.drawImage(
        getSoftDisc(puff.color),
        puff.x - reach,
        puff.y - reach,
        reach * 2,
        reach * 2
      )
    }
    this.drawFlyers(context)
    context.globalAlpha = 1
  }

  private drawFlyers(context: CanvasRenderingContext2D) {
    const { special } = this.theme.fall
    if (special !== 'bats' && special !== 'magpies') return
    const kind = FLYERS[special]
    context.globalAlpha = 0.9
    for (const flyer of this.flyers) {
      const flap = Math.sin(this.time * kind.beat + flyer.phase)
      context.save()
      context.translate(flyer.x, flyer.y)
      // A bird heads where it flies; a bat looks the same both ways.
      if (special === 'magpies') {
        context.rotate((Math.sign(flyer.speed) * Math.PI) / 2)
        context.scale(0.72 + 0.28 * Math.abs(flap), 1)
      } else {
        context.scale(0.72 + 0.28 * Math.abs(flap), 0.86 + 0.24 * flap)
      }
      drawShape(context, kind.shape, flyer.size, kind.color)
      context.restore()
    }
  }

  private create(anywhere: boolean): FallingPiece {
    const { fall } = this.theme
    const near = Math.random()
    const depth = near * near
    const plain = fall.shapes.length === 0 || Math.random() < 0.45
    const blurred = near > 0.95
    const alpha = plain ? 0.35 + 0.55 * near : 0.45 + 0.5 * near
    const entry = fall.speed < 0 ? this.height + EDGE : -EDGE
    return {
      x: Math.random() * (this.width + 80) - 40,
      y: anywhere ? Math.random() * this.height : entry,
      near,
      size: plain ? 0.9 + 3 * depth : 3.6 + 6.4 * depth,
      speed: fall.speed * (0.55 + 1.15 * depth + 0.25 * near),
      color: pick(plain ? fall.specks : fall.colors, Math.random()),
      alpha: blurred ? alpha * 0.34 : alpha,
      shape: plain ? null : pick(fall.shapes, Math.random()),
      blurred,
      turn: Math.random() * TAU,
      spin: (Math.random() - 0.5) * 1.8,
      phase: Math.random() * TAU,
      sway: fall.sway * (0.4 + Math.random() * 0.8),
      drift: 0,
    }
  }

  private drawPiece(context: CanvasRenderingContext2D, piece: FallingPiece) {
    let alpha = piece.alpha
    if (this.theme.fall.twinkle) {
      const pace = this.time * (0.6 + piece.near) + piece.phase
      alpha *= 0.45 + 0.55 * Math.abs(Math.sin(pace))
    }
    context.globalAlpha = alpha
    if (piece.shape) {
      context.save()
      context.translate(piece.x, piece.y)
      if (UPRIGHT.has(piece.shape)) {
        // Hanging in the air: it only swings a little.
        context.rotate(Math.sin(this.time * 0.9 + piece.phase) * 0.22)
      } else {
        context.rotate(piece.turn)
        // Tumbling: the drawing is seen at a slant half of the time.
        if (piece.shape !== 'glint') {
          const slant = Math.abs(Math.cos(this.time * 1.3 + piece.phase))
          context.scale(1, 0.45 + 0.55 * slant)
        }
      }
      drawShape(context, piece.shape, piece.size, piece.color)
      context.restore()
      return
    }
    if (piece.blurred || piece.size > 2) {
      const reach = piece.size * (piece.blurred ? 4.2 : 1.35)
      context.drawImage(
        getSoftDisc(piece.color),
        piece.x - reach,
        piece.y - reach,
        reach * 2,
        reach * 2
      )
      return
    }
    context.fillStyle = piece.color
    context.beginPath()
    context.arc(piece.x, piece.y, piece.size, 0, TAU)
    context.fill()
  }

  private stepFireworks(seconds: number) {
    if (this.untilSpecial <= 0) {
      const pause = mix(2.6, 1.1, clamp(this.amount - 0.5, 0, 1))
      this.untilSpecial = pause * (0.6 + Math.random())
      this.burst(
        this.width * (0.08 + 0.84 * Math.random()),
        this.height * (0.1 + 0.42 * Math.random())
      )
    }
    const drag = Math.exp(-seconds * 1.9)
    for (const spark of this.sparks) {
      spark.life -= seconds
      spark.speedX *= drag
      spark.speedY = spark.speedY * drag + 46 * seconds
      spark.x += spark.speedX * seconds
      spark.y += spark.speedY * seconds
    }
    this.sparks = this.sparks.filter((spark) => spark.life > 0)
  }

  private burst(x: number, y: number) {
    const colors = [0, 1].map(() => pick(this.theme.fall.colors, Math.random()))
    const reach = 120 + Math.random() * 90
    for (let i = 0; i < 40; i += 1) {
      const angle = (i / 40) * TAU + Math.random() * 0.1
      const speed = reach * (i % 2 ? 1 : 0.62) * (0.92 + Math.random() * 0.16)
      const life = 1.1 + Math.random() * 0.6
      this.sparks.push({
        x,
        y,
        speedX: Math.cos(angle) * speed,
        speedY: Math.sin(angle) * speed,
        life,
        whole: life,
        color: colors[i % 2],
      })
    }
  }

  /** Handfuls of coloured powder, thrown up from somewhere on the page. */
  private stepPowder(seconds: number) {
    if (this.untilSpecial <= 0 && this.puffs.length < MAX_PUFFS) {
      const pause = mix(2.2, 0.9, clamp(this.amount - 0.5, 0, 1))
      this.untilSpecial = pause * (0.6 + Math.random())
      const x = this.width * (0.06 + 0.88 * Math.random())
      const y = this.height * (0.2 + 0.6 * Math.random())
      const color = pick(this.theme.fall.specks, Math.random())
      const aim = -Math.PI / 2 + (Math.random() - 0.5) * 1.2
      for (let i = 0; i < 16; i += 1) {
        const angle = aim + (Math.random() - 0.5) * 1.5
        const speed = 60 + Math.random() * 190
        const life = 1.6 + Math.random() * 1.4
        this.puffs.push({
          x,
          y,
          speedX: Math.cos(angle) * speed,
          speedY: Math.sin(angle) * speed,
          life,
          whole: life,
          color,
          size: 9 + Math.random() * 15,
        })
      }
    }
    const drag = Math.exp(-seconds * 2.2)
    for (const puff of this.puffs) {
      puff.life -= seconds
      puff.speedX *= drag
      puff.speedY = puff.speedY * drag + 14 * seconds
      puff.x += (puff.speedX + this.wind * 0.3) * seconds
      puff.y += puff.speedY * seconds
    }
    this.puffs = this.puffs.filter((puff) => puff.life > 0)
  }

  private stepFlyers(seconds: number) {
    if (this.untilSpecial <= 0 && this.flyers.length < MAX_FLYERS) {
      this.untilSpecial = 1.4 + Math.random() * 2.6
      const right = Math.random() < 0.5
      this.flyers.push({
        x: right ? -30 : this.width + 30,
        y: this.height * (0.08 + 0.5 * Math.random()),
        speed: (right ? 1 : -1) * (60 + Math.random() * 70),
        size: 9 + Math.random() * 9,
        phase: Math.random() * TAU,
      })
    }
    for (const flyer of this.flyers) {
      flyer.x += flyer.speed * seconds
      flyer.y += Math.sin(this.time * 1.7 + flyer.phase) * 26 * seconds
    }
    this.flyers = this.flyers.filter(
      (flyer) => flyer.x > -60 && flyer.x < this.width + 60
    )
  }
}
