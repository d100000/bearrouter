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

import { toIntlLocale } from '@/i18n/languages'

import type { HolidayThemeId } from '../types'
import type { HolidayConfig } from './api'
import { HolidayDot } from './holiday-dot'
import { HolidayPreview } from './holiday-preview'
import { getStyleLabel } from './labels'
import { formatWallClock, formatWallClockEnd } from './wall-clock'
import { getNextTheme, getSegmentAt, isPinnedAt, type Year } from './year'

function Fact(props: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className='text-muted-foreground'>{props.label}</dt>
      <dd>{props.children}</dd>
    </>
  )
}

/** Which style is shown at a time, why, until when, and how it looks. */
export function HolidayNow(props: {
  config: HolidayConfig
  year: Year
  /** Null for now. */
  time: number | null
  /** A theme to look at instead of the one of that time. */
  look: HolidayThemeId | null
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { config, year } = props
  const time = props.time ?? year.now
  const segment = getSegmentAt(year, time)
  const theme = segment?.theme ?? null
  const next = getNextTheme(year, time)
  const pinned = isPinnedAt(config, time)

  const getSource = () => {
    if (!config.enabled) return t('Holiday themes are off')
    if (pinned) return t('Switched by hand')
    return theme ? t('Timetable') : t('No holiday at this time')
  }

  return (
    <section
      aria-label={t('Current style')}
      className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:items-center'
    >
      <div className='min-w-0 space-y-4' aria-live='polite'>
        <div className='space-y-1'>
          <p className='text-muted-foreground text-sm'>
            {props.time === null
              ? t('On now')
              : t('Style on {{date}}', {
                  date: formatWallClock(props.time, locale),
                })}
          </p>
          <p className='flex items-center gap-3 text-2xl leading-tight font-normal sm:text-3xl'>
            <HolidayDot theme={theme} />
            {t(getStyleLabel(theme))}
          </p>
        </div>
        <dl className='grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-1.5 text-sm'>
          <Fact label={t('Source')}>{getSource()}</Fact>
          {segment && segment.end < year.to && (theme || pinned) ? (
            <Fact label={pinned ? t('Show until') : t('Last day')}>
              {pinned
                ? formatWallClock(segment.end, locale)
                : formatWallClockEnd(segment.end, locale)}
            </Fact>
          ) : null}
          {next ? (
            <Fact label={t('Next theme')}>
              {t('{{theme}}, from {{date}}', {
                theme: t(getStyleLabel(next.theme)),
                date: formatWallClock(next.start, locale),
              })}
            </Fact>
          ) : null}
        </dl>
        {props.look ? (
          <p className='text-warning text-sm'>
            {t('The preview shows {{theme}}.', {
              theme: t(getStyleLabel(props.look)),
            })}
          </p>
        ) : null}
      </div>
      <HolidayPreview theme={props.look ?? theme} config={config} />
    </section>
  )
}
