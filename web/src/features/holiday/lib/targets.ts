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
import type { PileKind } from './ledges'

/** A canvas inside an element of the page that wants to be decorated. */
export type HolidayTarget = {
  canvas: HTMLCanvasElement
  kind: PileKind | 'corner'
}

/** The decorated elements of one page. They come and go with its components. */
export class HolidayTargets {
  private readonly items = new Set<HolidayTarget>()
  private readonly listeners = new Set<() => void>()

  /** Adds a target and returns how to take it away again. */
  add(target: HolidayTarget): () => void {
    this.items.add(target)
    this.notify()
    return () => {
      this.items.delete(target)
      this.notify()
    }
  }

  list(): HolidayTarget[] {
    return [...this.items]
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify() {
    for (const listener of this.listeners) listener()
  }
}
