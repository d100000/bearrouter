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
  Egg,
  Flame,
  Flower2,
  Ghost,
  Heart,
  Leaf,
  Moon,
  MoonStar,
  PartyPopper,
  TreePine,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

import { useHolidayScene } from '../context'
import { HOLIDAY_THEMES } from '../lib/themes'
import type { HolidayThemeId } from '../types'

/**
 * What people wish each other on the holiday, with a picture that stands for
 * it. Translation keys; every new one also belongs in `i18n/static-keys.ts`.
 */
const HOLIDAY_GREETINGS: Record<
  HolidayThemeId,
  { icon: LucideIcon; text: string }
> = {
  christmas: { icon: TreePine, text: 'Merry Christmas' },
  newyear: { icon: PartyPopper, text: 'Happy New Year' },
  lunar: { icon: Flower2, text: 'Happy Lunar New Year' },
  valentine: { icon: Heart, text: "Happy Valentine's Day" },
  eid: { icon: MoonStar, text: 'Eid Mubarak' },
  easter: { icon: Egg, text: 'Happy Easter' },
  midautumn: { icon: Moon, text: 'Happy Mid-Autumn Festival' },
  halloween: { icon: Ghost, text: 'Happy Halloween' },
  diwali: { icon: Flame, text: 'Happy Diwali' },
  thanksgiving: { icon: Leaf, text: 'Happy Thanksgiving' },
}

/**
 * Says which holiday the decoration of the page belongs to: the wish of the
 * holiday in the language of the page, for the line below the site name. Snow
 * or petals alone do not tell a visitor that. The picture has the colour of
 * the theme and the words the colour of the text around them.
 */
export function HolidayGreeting(props: { className?: string }) {
  const { t } = useTranslation()
  const { theme, leaving, greeting } = useHolidayScene()
  if (!theme || !greeting) return null
  const { icon: Icon, text } = HOLIDAY_GREETINGS[theme]
  return (
    <span
      className={cn(
        'flex min-w-0 items-start gap-1 text-xs leading-tight font-medium tracking-normal transition-opacity duration-300 motion-reduce:transition-none',
        leaving && 'opacity-0',
        props.className
      )}
    >
      <Icon
        aria-hidden='true'
        className='size-3.5 shrink-0'
        style={{ color: HOLIDAY_THEMES[theme].swatch }}
      />
      {/* A long wish on a narrow bar takes a second line before it is cut. */}
      <span className='line-clamp-2 text-balance'>{t(text)}</span>
    </span>
  )
}
