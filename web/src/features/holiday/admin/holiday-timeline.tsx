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
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Slider } from '@/components/ui/slider'
import { AdminSection } from '@/features/subscriptions/admin-ui'
import { toIntlLocale } from '@/i18n/languages'
import { cn } from '@/lib/utils'

import { HOLIDAY_THEMES } from '../lib/themes'
import { HOLIDAY_THEME_IDS } from '../types'
import type { HolidayConfig } from './api'
import { HolidayDot } from './holiday-dot'
import { HOLIDAY_THEME_LABELS } from './labels'
import { DAY_MS, formatWallClock } from './wall-clock'
import type { Year } from './year'

const LABEL_ID = 'holiday-timeline-label'

function getMonthStarts(year: Year): number[] {
  const first = new Date(year.from)
  return Array.from({ length: 12 }, (_, i) =>
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + i, 1)
  )
}

/** The slots of twelve months, with a slider to look at any day of them. */
export function HolidayTimeline(props: {
  config: HolidayConfig
  year: Year
  /** Null for now. */
  time: number | null
  onChange: (time: number | null) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { year, config } = props
  const time = props.time ?? year.now
  const today = Math.floor((year.now - year.from) / DAY_MS)
  const days = Math.round((year.to - year.from) / DAY_MS)
  const getLeft = (at: number) =>
    Math.min(100, Math.max(0, ((at - year.from) / (year.to - year.from)) * 100))
  const monthName = new Intl.DateTimeFormat(locale, {
    month: 'short',
    timeZone: 'UTC',
  })

  const handleSlide = (value: number | readonly number[]) => {
    const day = Array.isArray(value) ? value[0] : value
    // Noon stands for the day; what is over cannot be previewed.
    props.onChange(day <= today ? null : year.from + day * DAY_MS + DAY_MS / 2)
  }

  return (
    <AdminSection
      title={t('The coming year')}
      description={t(
        'Move the slider to see the style of a day. Where two themes meet, the one that started later is shown.'
      )}
      actions={
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={props.time === null}
          onClick={() => props.onChange(null)}
        >
          {t('Back to now')}
        </Button>
      }
    >
      <span id={LABEL_ID} className='sr-only'>
        {t('Day to preview')}
      </span>
      <div className='grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 text-xs'>
        <div />
        {/* The thumb stops at the edge; the margin puts its middle there. */}
        <div className='-mx-1.5'>
          <Slider
            className='py-2'
            aria-labelledby={LABEL_ID}
            min={0}
            max={days}
            step={1}
            value={[Math.floor((time - year.from) / DAY_MS)]}
            onValueChange={handleSlide}
          />
        </div>
        <div />
        <div aria-hidden='true' className='text-muted-foreground relative h-6'>
          {getMonthStarts(year).map((month, i) => (
            <span
              key={month}
              className={cn(
                'absolute whitespace-nowrap',
                i % 3 !== 0 && 'max-md:hidden'
              )}
              style={{ left: `${getLeft(month)}%` }}
            >
              {monthName.format(month)}
            </span>
          ))}
        </div>
        <ul aria-hidden='true' className='contents'>
          {HOLIDAY_THEME_IDS.map((theme, row) => (
            <li key={theme} className='contents'>
              <span className='flex h-7 items-center gap-2'>
                <HolidayDot theme={theme} className='size-2' />
                <span className='max-w-24 truncate sm:max-w-none'>
                  {t(HOLIDAY_THEME_LABELS[theme])}
                </span>
              </span>
              <span className='border-border relative h-7 border-b'>
                {year.slots
                  .filter(
                    (slot) => slot.theme === theme && slot.start < year.to
                  )
                  .map((slot) => (
                    <span
                      key={slot.start}
                      className={cn(
                        'absolute top-2 h-3 min-w-1 rounded-full',
                        (config.themes[theme]?.disabled || !config.enabled) &&
                          'opacity-30'
                      )}
                      style={{
                        left: `${getLeft(slot.start)}%`,
                        width: `${getLeft(slot.end) - getLeft(slot.start)}%`,
                        backgroundColor: HOLIDAY_THEMES[theme].swatch,
                      }}
                    />
                  ))}
                <span
                  className={cn(
                    'bg-foreground absolute inset-y-0 w-px',
                    row === 0 && '-top-2'
                  )}
                  style={{ left: `${getLeft(time)}%` }}
                />
              </span>
            </li>
          ))}
        </ul>
      </div>
      <p className='sr-only' aria-live='polite'>
        {formatWallClock(Math.floor(time / DAY_MS) * DAY_MS, locale)}
      </p>
    </AdminSection>
  )
}
