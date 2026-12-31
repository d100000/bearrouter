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
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useNow } from '@/hooks/use-now'
import { toIntlLocale } from '@/i18n/languages'

import { useHolidayScene } from '../context'
import { HOLIDAY_GREETINGS } from '../lib/greetings'
import { HOLIDAY_THEMES } from '../lib/themes'
import { HolidayPile } from './holiday-edge'

/** A number with two digits and its unit in the language of the page. */
function getClockParts(seconds: number, locale?: string) {
  return [
    { unit: 'day', value: Math.floor(seconds / 86_400) },
    { unit: 'hour', value: Math.floor(seconds / 3600) % 24 },
    { unit: 'minute', value: Math.floor(seconds / 60) % 60 },
    { unit: 'second', value: seconds % 60 },
  ].map(({ unit, value }) => {
    const parts = new Intl.NumberFormat(locale, {
      style: 'unit',
      unit,
      unitDisplay: 'short',
      minimumIntegerDigits: 2,
    }).formatToParts(value)
    const pick = (isUnit: boolean) =>
      parts
        .filter((part) => (part.type === 'unit') === isUnit)
        .map((part) => part.value)
        .join('')
        .trim()
    return { unit, figure: pick(false), label: pick(true) }
  })
}

type CountdownCopy = {
  /** What to do with the days that are left. */
  headline?: string
  note?: string
  action?: ReactNode
}

/**
 * Counts down to the end of the holiday whose theme is on, in the colours of
 * the theme. It says what ends: the holiday, not a price. Without a theme, or
 * without an end, there is nothing to show.
 */
export function HolidayCountdown(props: CountdownCopy) {
  const { theme, leaving, greeting, endsAt } = useHolidayScene()
  if (!theme || leaving || !greeting || endsAt === null) return null
  return <Clock {...props} theme={theme} endsAt={endsAt} />
}

function Clock(
  props: CountdownCopy & { theme: keyof typeof HOLIDAY_THEMES; endsAt: number }
) {
  const { t, i18n } = useTranslation()
  const now = useNow(1000)
  const seconds = Math.floor(props.endsAt / 1000) - now
  if (seconds <= 0) return null

  const { icon: Icon, text } = HOLIDAY_GREETINGS[props.theme]
  const { swatch, haze, ink } = HOLIDAY_THEMES[props.theme]
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  return (
    <section
      aria-label={t(text)}
      className='relative isolate flex flex-wrap items-center gap-x-8 gap-y-2.5 rounded-lg border px-4 py-3 md:px-6 md:py-4.5'
      style={{
        borderColor: `color-mix(in srgb, ${swatch} 55%, transparent)`,
        backgroundImage: `linear-gradient(100deg, rgba(${haze},0.34), rgba(${haze},0.08) 60%, rgba(${haze},0.24))`,
      }}
    >
      <HolidayPile kind='box' />
      <div className='flex min-w-0 flex-1 basis-72 flex-col gap-0.5'>
        {/* A phone has the greeting in its top bar, right above. */}
        <p
          className='flex items-center gap-2 text-sm font-semibold max-md:sr-only'
          style={{ color: ink }}
        >
          <Icon
            aria-hidden='true'
            className='size-4.5 shrink-0'
            style={{ color: swatch }}
          />
          {t(text)}
        </p>
        {props.headline && (
          <p className='md:type-heading-xs text-base leading-snug font-semibold text-balance'>
            {props.headline}
          </p>
        )}
        {props.note && <p className='text-sm'>{props.note}</p>}
      </div>
      <div
        role='timer'
        aria-label={`${t(text)}, ${t('The holiday ends in')}`}
        className='flex flex-wrap items-baseline gap-x-3 gap-y-0.5 md:flex-col'
      >
        <span className='text-xs md:text-sm'>{t('The holiday ends in')}</span>
        <span className='flex gap-3 tabular-nums md:gap-4'>
          {getClockParts(seconds, locale).map((part) => (
            <span key={part.unit} className='flex items-baseline gap-1'>
              <span
                className='md:type-figure text-lg leading-tight font-semibold'
                style={{ color: ink }}
              >
                {part.figure}
              </span>
              <span className='text-xs'>{part.label}</span>
            </span>
          ))}
        </span>
      </div>
      {props.action}
    </section>
  )
}
