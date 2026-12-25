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

import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { OptionTabs } from '@/features/subscriptions/admin-ui'
import { SettingsSwitchField } from '@/features/system-settings/components/settings-form-layout'

import type { HolidayThemeSetting } from './api'
import { HOLIDAY_RULE_LABELS, HOLIDAY_THEME_LABELS } from './labels'
import { DAY_MS, parseWallClock, toWallClock } from './wall-clock'
import type { ThemeRow } from './year'

type DateMode = 'holiday' | 'own'

/** The server checks the same; here the message appears beside the fields. */
function findDateProblem(start: string, end: string, yearly: boolean) {
  const length = parseWallClock(end) - parseWallClock(start)
  if (!(length > 0)) return 'The end must be after the start'
  if (yearly && length > 365 * DAY_MS) {
    return 'Dates that repeat every year must span less than a year'
  }
  return null
}

/** Lets a theme follow its holiday or gives it dates of its own. */
export function HolidayDatesDialog(props: {
  row: ThemeRow
  setting: HolidayThemeSetting
  onClose: () => void
  onApply: (setting: HolidayThemeSetting) => void
}) {
  const { t } = useTranslation()
  const { row, setting } = props
  const [mode, setMode] = useState<DateMode>(setting.start ? 'own' : 'holiday')
  // Own dates begin as those of the holiday.
  const [start, setStart] = useState(
    setting.start || (row.slot ? toWallClock(row.slot.start) : '')
  )
  const [end, setEnd] = useState(
    setting.end || (row.slot ? toWallClock(row.slot.end) : '')
  )
  const [yearly, setYearly] = useState(setting.yearly)
  const problem = mode === 'own' ? findDateProblem(start, end, yearly) : null

  const handleApply = () => {
    if (problem) return
    const dates = mode === 'own' ? { start, end } : { start: '', end: '' }
    props.onApply({ ...setting, ...dates, yearly })
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
      title={t(HOLIDAY_THEME_LABELS[row.theme])}
      description={t('Times are in the time zone of the site.')}
      footer={
        <>
          <Button type='button' variant='outline' onClick={props.onClose}>
            {t('Cancel')}
          </Button>
          <Button
            type='button'
            disabled={problem !== null}
            onClick={handleApply}
          >
            {t('Done')}
          </Button>
        </>
      }
    >
      <div className='space-y-5'>
        <OptionTabs<DateMode>
          aria-label={t('Date rule')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'holiday', label: t('Follow the holiday') },
            { value: 'own', label: t('Own dates') },
          ]}
        />
        {mode === 'holiday' ? (
          <p className='text-muted-foreground text-sm'>
            {t(HOLIDAY_RULE_LABELS[row.theme])}
          </p>
        ) : (
          <div className='space-y-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <div className='space-y-1.5'>
                <Label htmlFor='holiday-start'>{t('Start time')}</Label>
                <Input
                  id='holiday-start'
                  type='datetime-local'
                  value={start}
                  onChange={(event) => setStart(event.target.value)}
                />
              </div>
              <div className='space-y-1.5'>
                <Label htmlFor='holiday-end'>{t('End time')}</Label>
                <Input
                  id='holiday-end'
                  type='datetime-local'
                  value={end}
                  aria-invalid={problem !== null}
                  aria-describedby={problem ? 'holiday-problem' : undefined}
                  onChange={(event) => setEnd(event.target.value)}
                />
              </div>
            </div>
            {problem ? (
              <p
                id='holiday-problem'
                role='alert'
                className='text-destructive text-sm'
              >
                {t(problem)}
              </p>
            ) : null}
            <SettingsSwitchField
              controlId='holiday-yearly'
              checked={yearly}
              onCheckedChange={setYearly}
              label={t('Repeat every year')}
            />
          </div>
        )}
      </div>
    </Dialog>
  )
}
