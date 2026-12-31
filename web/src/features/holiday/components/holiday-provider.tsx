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
import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { useStatus } from '@/hooks/use-status'
import { useEffectsStore } from '@/stores/effects-store'
import { useHolidayStore } from '@/stores/holiday-store'

import { HolidayContext } from '../context'
import {
  getHolidayEnd,
  getNextChange,
  getThemeAt,
  readHolidayStatus,
} from '../lib/schedule'
import { HolidayTargets } from '../lib/targets'
import type {
  HolidayAmount,
  HolidayArea,
  HolidayStatus,
  HolidayThemeId,
} from '../types'

/** The pictures of the old theme fade out before the new ones appear. */
const FADE_MS = 380
/** Timers cannot wait for months; a page looks again at least this often. */
const MAX_WAIT_MS = 60 * 60 * 1000

/** The theme that is due, also when its time comes while the page is open. */
function useDueTheme(status: HolidayStatus | null) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const next = status && getNextChange(status, now)
    if (!next) return
    const wait = Math.min(Math.max(0, next - Date.now()), MAX_WAIT_MS)
    const timer = window.setTimeout(() => setNow(Date.now()), wait)
    return () => window.clearTimeout(timer)
  }, [status, now])
  return {
    due: status && getThemeAt(status, now),
    endsAt: status && getHolidayEnd(status, now),
  }
}

/** Holds on to a theme that is no longer due until it has faded out. */
function useFadingTheme(due: HolidayThemeId | null) {
  const [theme, setTheme] = useState(due)
  useEffect(() => {
    if (theme === due) return
    const timer = window.setTimeout(() => setTheme(due), theme ? FADE_MS : 0)
    return () => window.clearTimeout(timer)
  }, [theme, due])
  return { theme, leaving: theme !== null && theme !== due }
}

/** One step less of what falls, for a page that has a picture of its own. */
const LIGHTER: Record<HolidayAmount, HolidayAmount> = {
  few: 'few',
  normal: 'few',
  many: 'normal',
}

/** Gives a page the holiday theme of its area, if one is due there. */
export function HolidayProvider(props: {
  area: HolidayArea
  /** For a page whose own picture should stay the main thing on it. */
  lighter?: boolean
  children: ReactNode
}) {
  const { status } = useStatus()
  const hidden = useHolidayStore((state) => state.hidden)
  // Without effects the theme keeps its greeting and the colours on the bear.
  const still = useEffectsStore((state) => state.still)
  const [targets] = useState(() => new HolidayTargets())
  const holiday = useMemo(
    () => readHolidayStatus(status?.holiday),
    [status?.holiday]
  )
  const { due, endsAt } = useDueTheme(holiday)
  const shown = !hidden && holiday?.areas.includes(props.area) ? due : null
  const { theme, leaving } = useFadingTheme(shown)

  const amount = holiday?.amount ?? 'normal'
  const scene = useMemo(
    () => ({
      theme,
      leaving,
      amount: props.lighter ? LIGHTER[amount] : amount,
      parts: still ? [] : (holiday?.parts ?? []),
      dust: holiday?.parts.includes('pile') ?? false,
      greeting: holiday?.greeting !== false,
      endsAt,
      targets,
    }),
    [theme, leaving, holiday, amount, props.lighter, endsAt, targets, still]
  )
  return <HolidayContext value={scene}>{props.children}</HolidayContext>
}
