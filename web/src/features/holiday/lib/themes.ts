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
import type { HolidayThemeId } from '../types'
import type { ShapeName } from './drawing'

export type CornerName =
  | 'frost'
  | 'burst'
  | 'plum'
  | 'hearts'
  | 'lattice'
  | 'vine'
  | 'halo'
  | 'web'
  | 'rangoli'
  | 'wheat'

export type HolidayTheme = {
  /** Stands for the theme beside its name on the settings page. */
  swatch: string
  /** What drifts over the page: plain dots and drawings. */
  fall: {
    specks: string[]
    shapes: ShapeName[]
    colors: string[]
    /** Pixels a second; what rises has a negative speed. */
    speed: number
    sway: number
    twinkle?: boolean
    special?: 'fireworks' | 'bats'
  }
  /** What gathers on edges. */
  pile: {
    kind: 'snow' | 'pieces' | 'grass' | 'lamps'
    shapes: ShapeName[]
    colors: string[]
    size: number
  }
  corner: CornerName
  /** Light behind the corner drawing, as `r,g,b`. */
  haze: string
  /** Colour of its lines. */
  ink: string
}

/**
 * The built-in themes. Their colours appear in the decoration only, so text
 * keeps its contrast; the drawings of religious holidays are patterns, lamps
 * and light.
 */
export const HOLIDAY_THEMES: Record<HolidayThemeId, HolidayTheme> = {
  christmas: {
    swatch: '#dfe9f7',
    fall: {
      specks: ['#ffffff', '#dfe9f7', '#a9bbd6'],
      shapes: [],
      colors: [],
      speed: 34,
      sway: 16,
    },
    pile: { kind: 'snow', shapes: [], colors: [], size: 0 },
    corner: 'frost',
    haze: '150,180,230',
    ink: '#dbe8ff',
  },
  newyear: {
    swatch: '#ffd36b',
    fall: {
      specks: ['#ffd36b', '#ffffff', '#bda8ff'],
      shapes: ['paper', 'glint'],
      colors: ['#ffb829', '#8052ff', '#ffffff', '#e45bd0', '#35c9a5'],
      speed: 40,
      sway: 22,
      special: 'fireworks',
    },
    pile: {
      kind: 'pieces',
      shapes: ['paper', 'paper', 'glint'],
      colors: ['#ffb829', '#8052ff', '#ffffff', '#e45bd0', '#35c9a5'],
      size: 5,
    },
    corner: 'burst',
    haze: '150,110,255',
    ink: '#ffdf94',
  },
  lunar: {
    swatch: '#ff4b3e',
    fall: {
      specks: ['#ff6a5c', '#ffb3a8', '#ffd36b'],
      shapes: ['petal', 'petal', 'plum'],
      colors: ['#ff4b3e', '#ff7a6b', '#ffb3a8'],
      speed: 30,
      sway: 26,
    },
    pile: {
      kind: 'pieces',
      shapes: ['petal', 'petal', 'plum'],
      colors: ['#ff4b3e', '#e0342b', '#ff7a6b', '#ffb3a8'],
      size: 6,
    },
    corner: 'plum',
    haze: '255,70,50',
    ink: '#ff8d80',
  },
  valentine: {
    swatch: '#ff5c93',
    fall: {
      specks: ['#ff8fb5', '#ffd0e0', '#ff5c93'],
      shapes: ['petal', 'heart'],
      colors: ['#ff5c93', '#e63b6f', '#ffb0cb'],
      speed: 28,
      sway: 28,
    },
    pile: {
      kind: 'pieces',
      shapes: ['petal', 'petal', 'heart'],
      colors: ['#ff5c93', '#e63b6f', '#ff8fb5', '#ffc4d8'],
      size: 6,
    },
    corner: 'hearts',
    haze: '255,80,140',
    ink: '#ff9dc0',
  },
  eid: {
    swatch: '#35c9a5',
    fall: {
      specks: ['#ffe3a1', '#ffffff', '#7fe3c9'],
      shapes: ['glint', 'star'],
      colors: ['#ffd36b', '#ffe3a1', '#7fe3c9'],
      speed: 5,
      sway: 8,
      twinkle: true,
    },
    pile: {
      kind: 'pieces',
      shapes: ['glint', 'dot', 'star'],
      colors: ['#ffd36b', '#ffb829', '#ffe9b8', '#35c9a5'],
      size: 4.2,
    },
    corner: 'lattice',
    haze: '40,190,150',
    ink: '#ffdf94',
  },
  easter: {
    swatch: '#c6a8ff',
    fall: {
      specks: ['#ffc4d8', '#ffffff', '#c6a8ff'],
      shapes: ['petal', 'osmanthus'],
      colors: ['#ffc4d8', '#ffe3ee', '#c6a8ff', '#ffe08a'],
      speed: 26,
      sway: 28,
    },
    pile: {
      kind: 'grass',
      shapes: ['egg'],
      colors: ['#ffc4d8', '#c6a8ff', '#ffd36b', '#7fe3c9'],
      size: 6,
    },
    corner: 'vine',
    haze: '150,120,255',
    ink: '#8fe3c6',
  },
  midautumn: {
    swatch: '#ffcf5c',
    fall: {
      specks: ['#ffd36b', '#fff2c4', '#ffb829'],
      shapes: ['osmanthus'],
      colors: ['#ffcf5c', '#ffb829', '#ffe6a6'],
      speed: 20,
      sway: 18,
    },
    pile: {
      kind: 'pieces',
      shapes: ['osmanthus', 'osmanthus', 'dot'],
      colors: ['#ffcf5c', '#ffb829', '#ffe6a6'],
      size: 4.6,
    },
    corner: 'halo',
    haze: '255,200,90',
    ink: '#ffe0a0',
  },
  halloween: {
    swatch: '#ff7a1a',
    fall: {
      specks: ['#ff7a1a', '#ffb829', '#bda8ff'],
      shapes: ['dot'],
      colors: ['#ff7a1a', '#ffb829'],
      speed: -26,
      sway: 20,
      twinkle: true,
      special: 'bats',
    },
    pile: {
      kind: 'pieces',
      shapes: ['leaf', 'leaf', 'dot'],
      colors: ['#ff7a1a', '#c2500c', '#7d3fd6', '#5b2a9e', '#ffb829'],
      size: 6.4,
    },
    corner: 'web',
    haze: '130,60,220',
    ink: '#d9ccff',
  },
  diwali: {
    swatch: '#ff9d2e',
    fall: {
      specks: ['#ffb829', '#ffe08a', '#ff8a3d'],
      shapes: ['marigold', 'dot'],
      colors: ['#ff9d2e', '#ffc24a', '#ff7a1a'],
      speed: -18,
      sway: 14,
      twinkle: true,
    },
    pile: {
      kind: 'lamps',
      shapes: ['marigold', 'dot'],
      colors: ['#ff9d2e', '#ffc24a', '#ff7a1a'],
      size: 5.4,
    },
    corner: 'rangoli',
    haze: '255,140,40',
    ink: '#ffc88a',
  },
  thanksgiving: {
    swatch: '#e0692a',
    fall: {
      specks: ['#e0692a', '#ffb829', '#ffd9a0'],
      shapes: ['leaf'],
      colors: ['#e0692a', '#c7401f', '#ffb829', '#f08c2e'],
      speed: 36,
      sway: 34,
    },
    pile: {
      kind: 'pieces',
      shapes: ['leaf'],
      colors: ['#e0692a', '#c7401f', '#ffb829', '#f08c2e', '#8f3a18'],
      size: 7,
    },
    corner: 'wheat',
    haze: '230,120,40',
    ink: '#ffcf8f',
  },
}
