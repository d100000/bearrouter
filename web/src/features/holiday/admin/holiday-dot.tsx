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
import { cn } from '@/lib/utils'

import { HOLIDAY_THEMES } from '../lib/themes'
import type { HolidayThemeId } from '../types'

/** The colour of a theme beside its name; grey for the standard style. */
export function HolidayDot(props: {
  theme: HolidayThemeId | null
  className?: string
}) {
  return (
    <span
      aria-hidden='true'
      className={cn(
        'bg-muted-foreground inline-block size-2.5 shrink-0 rounded-full',
        props.className
      )}
      style={
        props.theme
          ? { backgroundColor: HOLIDAY_THEMES[props.theme].swatch }
          : undefined
      }
    />
  )
}
