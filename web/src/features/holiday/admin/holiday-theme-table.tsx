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
import type { TFunction } from 'i18next'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { AdminSection } from '@/features/subscriptions/admin-ui'
import { toIntlLocale } from '@/i18n/languages'

import type { HolidayThemeId } from '../types'
import type { HolidayConfig, HolidayThemeSetting } from './api'
import { HolidayDatesDialog } from './holiday-dates-dialog'
import { HolidayDot } from './holiday-dot'
import {
  getStyleLabel,
  HOLIDAY_RULE_LABELS,
  HOLIDAY_THEME_LABELS,
} from './labels'
import { formatWallClock, formatWallClockEnd } from './wall-clock'
import { getThemeRows, type ThemeRow, type ThemeState, type Year } from './year'

const FOLLOWS_HOLIDAY: HolidayThemeSetting = {
  disabled: false,
  start: '',
  end: '',
  yearly: true,
}

function describeState(
  state: ThemeState,
  t: TFunction,
  locale?: string
): string {
  switch (state.kind) {
    case 'off':
      return t('Off')
    case 'live':
      return t('On now')
    case 'over':
      return t('Ended')
    case 'covered':
      return t('Behind {{theme}}', { theme: t(getStyleLabel(state.by)) })
    case 'coming':
      return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(
        state.days,
        'day'
      )
  }
}

function describeDates(row: ThemeRow, config: HolidayConfig): string {
  const own = config.themes[row.theme]
  if (!own?.start) return HOLIDAY_RULE_LABELS[row.theme]
  return own.yearly ? 'Own dates, every year' : 'Own dates, once'
}

/** Every built-in theme with its dates, a switch and a way to change them. */
export function HolidayThemeTable(props: {
  config: HolidayConfig
  year: Year
  onChange: (theme: HolidayThemeId, setting: HolidayThemeSetting) => void
  onLook: (theme: HolidayThemeId) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const [editing, setEditing] = useState<ThemeRow | null>(null)
  const { config, year } = props
  const getSetting = (theme: HolidayThemeId) =>
    config.themes[theme] ?? FOLLOWS_HOLIDAY

  const columns: StaticDataTableColumn<ThemeRow>[] = [
    {
      id: 'theme',
      header: t('Theme'),
      cell: (row) => (
        <span className='flex items-center gap-2.5'>
          <HolidayDot theme={row.theme} />
          {t(HOLIDAY_THEME_LABELS[row.theme])}
        </span>
      ),
    },
    {
      id: 'dates',
      header: t('Date rule'),
      cellClassName: 'text-muted-foreground min-w-52 whitespace-normal',
      cell: (row) => t(describeDates(row, config)),
    },
    {
      id: 'slot',
      header: t('Next time'),
      cellClassName: 'tabular-nums',
      cell: (row) =>
        row.slot
          ? `${formatWallClock(row.slot.start, locale)} – ${formatWallClockEnd(row.slot.end, locale)}`
          : '—',
    },
    {
      id: 'state',
      header: t('Status'),
      cellClassName: (row) =>
        row.state.kind === 'live' ? 'text-warning' : 'text-muted-foreground',
      cell: (row) => describeState(row.state, t, locale),
    },
    {
      id: 'enabled',
      header: t('Enabled'),
      cell: (row) => (
        <Switch
          checked={!getSetting(row.theme).disabled}
          onCheckedChange={(checked) =>
            props.onChange(row.theme, {
              ...getSetting(row.theme),
              disabled: !checked,
            })
          }
          aria-label={t('Use the {{theme}} theme', {
            theme: t(HOLIDAY_THEME_LABELS[row.theme]),
          })}
        />
      ),
    },
    {
      id: 'actions',
      header: <span className='sr-only'>{t('Actions')}</span>,
      cell: (row) => {
        const theme = t(HOLIDAY_THEME_LABELS[row.theme])
        return (
          <span className='flex justify-end gap-1'>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              aria-label={`${t('Preview')}: ${theme}`}
              onClick={() => props.onLook(row.theme)}
            >
              {t('Preview')}
            </Button>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              aria-label={`${t('Edit dates')}: ${theme}`}
              onClick={() => setEditing(row)}
            >
              {t('Edit dates')}
            </Button>
          </span>
        )
      },
    },
  ]

  return (
    <AdminSection title={t('Holiday themes')}>
      <StaticDataTable
        columns={columns}
        data={getThemeRows(year, config)}
        getRowKey={(row) => row.theme}
      />
      {editing ? (
        <HolidayDatesDialog
          row={editing}
          setting={getSetting(editing.theme)}
          onClose={() => setEditing(null)}
          onApply={(setting) => {
            props.onChange(editing.theme, setting)
            setEditing(null)
          }}
        />
      ) : null}
    </AdminSection>
  )
}
