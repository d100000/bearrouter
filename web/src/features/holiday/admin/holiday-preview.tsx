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
import { ArrowUp } from 'lucide-react'
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { HolidayCorner, HolidayPile } from '../components/holiday-edge'
import { HolidayFall } from '../components/holiday-fall'
import { HolidayGreeting } from '../components/holiday-greeting'
import { HolidayContext } from '../context'
import { HolidayTargets } from '../lib/targets'
import type { HolidayThemeId } from '../types'
import type { HolidayConfig } from './api'

/** A small page with a theme, whatever the theme of the site is. */
export function HolidayPreview(props: {
  theme: HolidayThemeId | null
  config: Pick<HolidayConfig, 'amount' | 'parts' | 'greeting'>
}) {
  const { t } = useTranslation()
  const { theme } = props
  const { amount, parts, greeting } = props.config
  const scene = useMemo(
    () => ({
      theme,
      leaving: false,
      amount,
      parts,
      dust: parts.includes('pile'),
      greeting,
      endsAt: null,
      targets: new HolidayTargets(),
    }),
    [theme, amount, parts, greeting]
  )
  return (
    <HolidayContext value={scene}>
      <div
        aria-hidden='true'
        className='bg-background relative isolate flex min-h-72 flex-col justify-center gap-10 overflow-hidden rounded-lg border px-6 py-10 sm:px-10'
      >
        <HolidayFall className='absolute inset-0 -z-5 size-full' />
        <div className='flex flex-col gap-3'>
          <HolidayGreeting />
          <p className='type-heading-sm relative'>
            <HolidayPile kind='text' />
            <span className='block'>{t('Stronger models.')}</span>{' '}
            <span className='block'>{t('Smaller bills.')}</span>
          </p>
        </div>
        <div className='bg-background relative isolate flex min-h-24 items-start justify-between gap-4 rounded-lg border p-4'>
          <HolidayPile kind='box' />
          <HolidayCorner />
          <span className='text-placeholder'>{t('Ask anything')}</span>
          <span className='bg-primary text-primary-foreground relative flex size-9 shrink-0 items-center justify-center self-end rounded-full'>
            <HolidayPile kind='pill' />
            <ArrowUp className='size-4' />
          </span>
        </div>
      </div>
    </HolidayContext>
  )
}
