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
  | 'waves'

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
    /**
     * Fireworks, thrown powder in the colours of `specks`, or animals that
     * cross the page.
     */
    special?: 'fireworks' | 'powder' | 'bats' | 'magpies'
  }
  /**
   * What gathers on edges. Grass hides its first shape, if it has one, and
   * blossoms in its colours.
   */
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
  lantern: {
    swatch: '#ff6a3c',
    fall: {
      specks: ['#ffb829', '#ffe3a1', '#ff8a3d'],
      shapes: ['lantern', 'lantern', 'dot'],
      colors: ['#ff5a3c', '#ff8a3d', '#ffb829'],
      speed: -16,
      sway: 12,
      twinkle: true,
    },
    pile: {
      kind: 'pieces',
      shapes: ['lantern', 'dot', 'dot'],
      colors: ['#ff5a3c', '#e0342b', '#ff8a3d', '#ffb829'],
      size: 7,
    },
    corner: 'halo',
    haze: '255,120,50',
    ink: '#ffc88a',
  },
  womensday: {
    swatch: '#b48cff',
    fall: {
      specks: ['#ffe08a', '#ffffff', '#c6a8ff'],
      shapes: ['dot', 'osmanthus', 'petal'],
      colors: ['#ffd84a', '#ffe98f', '#b48cff'],
      speed: 24,
      sway: 24,
    },
    pile: {
      kind: 'pieces',
      shapes: ['dot', 'osmanthus', 'petal'],
      colors: ['#ffd84a', '#ffc21f', '#ffe98f', '#b48cff'],
      size: 4.6,
    },
    corner: 'vine',
    haze: '170,120,255',
    ink: '#d9c8ff',
  },
  stpatrick: {
    swatch: '#2fb866',
    fall: {
      specks: ['#57d68a', '#b9f2c9', '#ffd36b'],
      shapes: ['clover', 'clover', 'glint'],
      colors: ['#2fb866', '#57d68a', '#ffd36b'],
      speed: 28,
      sway: 26,
    },
    pile: {
      kind: 'grass',
      shapes: ['clover'],
      colors: ['#2fb866', '#57d68a', '#ffd36b', '#ffffff'],
      size: 6,
    },
    corner: 'vine',
    haze: '40,190,100',
    ink: '#b9f2c9',
  },
  nowruz: {
    swatch: '#ff7d6b',
    fall: {
      specks: ['#ffc4d8', '#ffffff', '#8fe3a6'],
      shapes: ['petal'],
      colors: ['#ff5a5a', '#ff8fa3', '#ffd36b'],
      speed: 26,
      sway: 26,
    },
    pile: {
      kind: 'grass',
      shapes: ['egg'],
      colors: ['#ff5a5a', '#ffd36b', '#7fd8ff', '#ff8fa3'],
      size: 6,
    },
    corner: 'lattice',
    haze: '255,110,90',
    ink: '#ffdf94',
  },
  holi: {
    swatch: '#ff4f9a',
    fall: {
      specks: ['#ff4f9a', '#ffb829', '#35c9a5', '#5aa9ff', '#b06bff'],
      shapes: [],
      colors: [],
      speed: 14,
      sway: 20,
      special: 'powder',
    },
    pile: {
      kind: 'pieces',
      shapes: ['dot'],
      colors: [
        '#ff4f9a',
        '#ffb829',
        '#35c9a5',
        '#5aa9ff',
        '#b06bff',
        '#ffe14a',
      ],
      size: 4,
    },
    corner: 'rangoli',
    haze: '255,80,160',
    ink: '#ffc2de',
  },
  earthday: {
    swatch: '#3b9dff',
    fall: {
      specks: ['#7fd8ff', '#ffffff', '#8fe3a6'],
      shapes: ['blade', 'leaf'],
      colors: ['#35c96b', '#1f9c7f', '#8fe3a6'],
      speed: 26,
      sway: 30,
    },
    pile: {
      kind: 'grass',
      shapes: [],
      colors: ['#ffffff', '#7fd8ff', '#ffe08a'],
      size: 6,
    },
    corner: 'vine',
    haze: '60,150,255',
    ink: '#a9d8ff',
  },
  labourday: {
    swatch: '#e0342b',
    fall: {
      specks: ['#ff6a5c', '#ffd36b', '#ffffff'],
      shapes: ['paper', 'glint'],
      colors: ['#ff4b3e', '#ffb829', '#ffd36b'],
      speed: 38,
      sway: 22,
    },
    pile: {
      kind: 'pieces',
      shapes: ['paper', 'paper', 'glint'],
      colors: ['#ff4b3e', '#e0342b', '#ffb829', '#ffd36b'],
      size: 5,
    },
    corner: 'wheat',
    haze: '255,80,50',
    ink: '#ffcf8f',
  },
  mothersday: {
    swatch: '#ff8fb5',
    fall: {
      specks: ['#ffc4d8', '#ffffff', '#ff8fb5'],
      shapes: ['marigold', 'petal', 'petal'],
      colors: ['#ff7fa8', '#ff5c93', '#ffc4d8'],
      speed: 24,
      sway: 26,
    },
    pile: {
      kind: 'pieces',
      shapes: ['marigold', 'petal', 'petal'],
      colors: ['#ff7fa8', '#ff5c93', '#ffc4d8', '#ffe3ee'],
      size: 6,
    },
    corner: 'hearts',
    haze: '255,120,170',
    ink: '#ffc4d8',
  },
  childrensday: {
    swatch: '#5ac8fa',
    fall: {
      specks: ['#ffd36b', '#7fd8ff', '#ff8fb5'],
      shapes: ['balloon', 'balloon', 'paper'],
      colors: ['#ff5c6c', '#ffb829', '#35c9a5', '#5aa9ff', '#b06bff'],
      speed: -30,
      sway: 16,
    },
    pile: {
      kind: 'pieces',
      shapes: ['paper', 'paper', 'star'],
      colors: ['#ff5c6c', '#ffb829', '#35c9a5', '#5aa9ff', '#b06bff'],
      size: 5,
    },
    corner: 'burst',
    haze: '90,180,255',
    ink: '#bfe6ff',
  },
  dragonboat: {
    swatch: '#4bbf9a',
    fall: {
      specks: ['#8fe3a6', '#ffffff', '#7fd8ff'],
      shapes: ['blade', 'blade', 'zongzi'],
      colors: ['#2e9f62', '#57c184', '#1f7f5a'],
      speed: 28,
      sway: 26,
    },
    pile: {
      kind: 'pieces',
      shapes: ['zongzi', 'blade', 'blade'],
      colors: ['#2e9f62', '#57c184', '#1f7f5a', '#8fbf5a'],
      size: 7,
    },
    corner: 'waves',
    haze: '40,170,190',
    ink: '#a9ecff',
  },
  fathersday: {
    swatch: '#7da2ff',
    fall: {
      specks: ['#7da2ff', '#ffffff', '#bcd0ff'],
      shapes: ['star', 'glint'],
      colors: ['#7da2ff', '#bcd0ff', '#ffffff'],
      speed: 5,
      sway: 8,
      twinkle: true,
    },
    pile: {
      kind: 'pieces',
      shapes: ['star', 'glint', 'dot'],
      colors: ['#7da2ff', '#5a82f0', '#bcd0ff', '#ffffff'],
      size: 4.4,
    },
    corner: 'burst',
    haze: '90,130,255',
    ink: '#c9d8ff',
  },
  solstice: {
    swatch: '#ffb000',
    fall: {
      specks: ['#ffe08a', '#ffffff', '#ffb829'],
      shapes: ['glint', 'note'],
      colors: ['#ffd84a', '#ffb829', '#ff8a3d'],
      speed: -16,
      sway: 14,
      twinkle: true,
    },
    pile: {
      kind: 'pieces',
      shapes: ['glint', 'dot', 'note'],
      colors: ['#ffd84a', '#ffb829', '#ff8a3d', '#fff2c4'],
      size: 4.6,
    },
    corner: 'halo',
    haze: '255,180,40',
    ink: '#ffe0a0',
  },
  tanabata: {
    swatch: '#8fb4ff',
    fall: {
      specks: ['#bcd0ff', '#ffffff', '#ffe08a'],
      shapes: ['strip', 'strip', 'star'],
      colors: ['#5aa9ff', '#ff6b6b', '#ffd84a', '#ffffff', '#b06bff'],
      speed: 22,
      sway: 30,
    },
    pile: {
      kind: 'pieces',
      shapes: ['blade', 'blade', 'star'],
      colors: ['#2e9f62', '#57c184', '#8fe3a6', '#ffd84a'],
      size: 5.6,
    },
    corner: 'halo',
    haze: '110,150,255',
    ink: '#c9d8ff',
  },
  qixi: {
    swatch: '#d58bff',
    fall: {
      specks: ['#ffc4e6', '#ffffff', '#bda8ff'],
      shapes: ['star', 'glint'],
      colors: ['#ff9ad1', '#bda8ff', '#ffffff'],
      speed: 5,
      sway: 8,
      twinkle: true,
      special: 'magpies',
    },
    pile: {
      kind: 'pieces',
      shapes: ['glint', 'dot', 'star'],
      colors: ['#ff9ad1', '#bda8ff', '#ffffff', '#ffd9ee'],
      size: 4.2,
    },
    corner: 'halo',
    haze: '200,120,255',
    ink: '#e6ccff',
  },
  teachersday: {
    swatch: '#9ad0ff',
    fall: {
      specks: ['#ffe08a', '#ffffff', '#9ad0ff'],
      shapes: ['star', 'paper'],
      colors: ['#ffd84a', '#9ad0ff', '#ffffff'],
      speed: 30,
      sway: 22,
    },
    pile: {
      kind: 'pieces',
      shapes: ['star', 'paper', 'paper'],
      colors: ['#ffd84a', '#9ad0ff', '#ffffff', '#5aa9ff'],
      size: 5,
    },
    corner: 'vine',
    haze: '120,180,255',
    ink: '#cfe8ff',
  },
  dayofdead: {
    swatch: '#e45bd0',
    fall: {
      specks: ['#ffb829', '#e45bd0', '#ffe08a'],
      shapes: ['marigold', 'petal'],
      colors: ['#ff9d2e', '#ffc24a', '#ff7a1a'],
      speed: 24,
      sway: 22,
    },
    pile: {
      kind: 'lamps',
      shapes: ['marigold', 'marigold', 'paper'],
      colors: ['#ff9d2e', '#ffc24a', '#e45bd0', '#35c9a5', '#8052ff'],
      size: 5.4,
    },
    corner: 'rangoli',
    haze: '230,90,200',
    ink: '#ffc88a',
  },
}
