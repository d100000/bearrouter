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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { AdminSection } from '@/features/subscriptions/admin-ui'
import { toIntlLocale } from '@/i18n/languages'

import { HOLIDAY_THEME_IDS, isHolidayTheme } from '../types'
import type { HolidayConfig } from './api'
import {
  getStyleLabel,
  HOLIDAY_THEME_LABELS,
  STANDARD_STYLE_LABEL,
} from './labels'
import {
  DAY_MS,
  formatWallClock,
  parseWallClock,
  toWallClock,
} from './wall-clock'
import { isPinnedAt } from './year'

/** Shows one style right away, until a time. */
export function HolidayOverride(props: {
  config: HolidayConfig
  now: number
  isSaving: boolean
  onSwitch: (override: HolidayConfig['override']) => void
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { config, now } = props
  const [theme, setTheme] = useState('')
  const [until, setUntil] = useState(() => toWallClock(now + DAY_MS))
  const isLate = parseWallClock(until) > now
  const { override } = config

  return (
    <AdminSection
      title={t('Switch now')}
      description={t(
        'Shows one style at once, without saving. After the chosen time the site follows the timetable again.'
      )}
    >
      {isPinnedAt(config, now) ? (
        <div className='flex flex-wrap items-center gap-4'>
          <p>
            {t('{{theme}} is shown until {{date}}.', {
              theme: t(getStyleLabel(override.theme)),
              date: formatWallClock(parseWallClock(override.until), locale),
            })}
          </p>
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={props.isSaving}
            onClick={() => props.onSwitch({ theme: '', until: '' })}
          >
            {t('Follow the timetable again')}
          </Button>
        </div>
      ) : (
        <div className='space-y-3'>
          <div className='flex flex-wrap items-end gap-4'>
            <div className='space-y-1.5'>
              <Label htmlFor='holiday-pin-theme'>{t('Style')}</Label>
              <NativeSelect
                id='holiday-pin-theme'
                value={theme}
                onChange={(event) => setTheme(event.target.value)}
              >
                <NativeSelectOption value=''>
                  {t(STANDARD_STYLE_LABEL)}
                </NativeSelectOption>
                {HOLIDAY_THEME_IDS.map((id) => (
                  <NativeSelectOption key={id} value={id}>
                    {t(HOLIDAY_THEME_LABELS[id])}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <div className='space-y-1.5'>
              <Label htmlFor='holiday-pin-until'>{t('Show until')}</Label>
              <Input
                id='holiday-pin-until'
                type='datetime-local'
                className='w-fit'
                value={until}
                min={toWallClock(now)}
                aria-invalid={!isLate}
                onChange={(event) => setUntil(event.target.value)}
              />
            </div>
            <Button
              type='button'
              variant='outline'
              disabled={!config.enabled || !isLate || props.isSaving}
              onClick={() =>
                props.onSwitch({
                  theme: isHolidayTheme(theme) ? theme : '',
                  until,
                })
              }
            >
              {t('Switch now')}
            </Button>
          </div>
          {isLate ? null : (
            <p role='alert' className='text-destructive text-sm'>
              {t('Choose a time in the future.')}
            </p>
          )}
        </div>
      )}
    </AdminSection>
  )
}
