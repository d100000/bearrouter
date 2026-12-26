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
/** Points the wake keeps. The shader declares its array with this length. */
export const TRAIL_LENGTH = 14

/** Distance the pointer covers between two points, in half screen heights. */
const SPACING = 0.045
/** Seconds until a point has lost about two thirds of its strength. */
const FADE_SECONDS = 0.55
const MAX_SPEED = 3

type TrailPoint = {
  x: number
  y: number
  /** Direction and speed of the pointer when it passed. */
  dx: number
  dy: number
  strength: number
}

/**
 * Wake behind the pointer. Particles near a point are pushed aside and grow,
 * then settle as the point fades; the newest point stays while the pointer
 * rests on the page.
 */
export class PointerTrail {
  private points: TrailPoint[] = []
  private inside = false

  move(x: number, y: number, seconds: number) {
    const last = this.points[0]
    if (!last || !this.inside) {
      this.inside = true
      this.add({ x, y, dx: 0, dy: 0, strength: 0.2 })
      return
    }
    const distance = Math.hypot(x - last.x, y - last.y)
    const time = Math.max(seconds, 1 / 240)
    const scale = Math.min(1, MAX_SPEED / (distance / time || 1)) / time
    const dx = (x - last.x) * scale
    const dy = (y - last.y) * scale
    if (distance < SPACING) {
      last.x = x
      last.y = y
      last.strength = Math.min(1, last.strength + distance * 4)
      return
    }
    this.add({ x, y, dx, dy, strength: 1 })
  }

  leave() {
    this.inside = false
  }

  advance(seconds: number) {
    const keep = Math.exp(-seconds / FADE_SECONDS)
    for (const [index, point] of this.points.entries()) {
      const resting = index === 0 && this.inside
      point.dx *= keep
      point.dy *= keep
      point.strength = resting
        ? Math.max(0.55, point.strength * keep)
        : point.strength * keep
    }
    this.points = this.points.filter((point) => point.strength > 0.01)
  }

  /**
   * Fill `places` with x, y, strength and `speeds` with dx, dy per point.
   *
   * @returns How many points were written.
   */
  write(places: Float32Array, speeds: Float32Array): number {
    places.fill(0)
    speeds.fill(0)
    for (const [index, point] of this.points.entries()) {
      places.set([point.x, point.y, point.strength], index * 3)
      speeds.set([point.dx, point.dy], index * 2)
    }
    return this.points.length
  }

  private add(point: TrailPoint) {
    this.points = [point, ...this.points].slice(0, TRAIL_LENGTH)
  }
}
