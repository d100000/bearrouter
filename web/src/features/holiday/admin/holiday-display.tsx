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

import { AdminSection, OptionTabs } from '@/features/subscriptions/admin-ui'
import { SettingsSwitchField } from '@/features/system-settings/components/settings-form-layout'

import { HOLIDAY_AMOUNTS, HOLIDAY_AREAS, HOLIDAY_PARTS } from '../types'
import type { HolidayConfig } from './api'
import {
  HOLIDAY_AMOUNT_LABELS,
  HOLIDAY_AREA_LABELS,
  HOLIDAY_PART_LABELS,
} from './labels'

/** A switch for every entry of a list, which keeps the order of `all`. */
function SwitchList<Value extends string>(props: {
  title: string
  id: string
  all: readonly Value[]
  labels: Record<Value, string>
  value: Value[]
  onChange: (value: Value[]) => void
  /** More switches of the same group. */
  children?: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <fieldset className='min-w-0'>
      <legend className='text-sm font-medium'>{props.title}</legend>
      <div className='divide-border mt-1 divide-y'>
        {props.all.map((item) => (
          <SettingsSwitchField
            key={item}
            controlId={`${props.id}-${item}`}
            checked={props.value.includes(item)}
            onCheckedChange={(checked) =>
              props.onChange(
                props.all.filter((other) =>
                  other === item ? checked : props.value.includes(other)
                )
              )
            }
            label={t(props.labels[item])}
          />
        ))}
        {props.children}
      </div>
    </fieldset>
  )
}

/** How much of a theme is shown, and on which pages. */
export function HolidayDisplay(props: {
  config: HolidayConfig
  onChange: (change: Partial<HolidayConfig>) => void
}) {
  const { t } = useTranslation()
  const { config } = props
  return (
    <AdminSection title={t('What is shown')}>
      <div className='flex flex-wrap items-center gap-x-6 gap-y-2'>
        <span className='text-sm font-medium'>{t('How much falls')}</span>
        <OptionTabs
          aria-label={t('How much falls')}
          value={config.amount}
          onChange={(amount) => props.onChange({ amount })}
          options={HOLIDAY_AMOUNTS.map((value) => ({
            value,
            label: t(HOLIDAY_AMOUNT_LABELS[value]),
          }))}
        />
      </div>
      <div className='grid gap-x-12 gap-y-6 md:grid-cols-2'>
        <SwitchList
          id='holiday-part'
          title={t('Decoration')}
          all={HOLIDAY_PARTS}
          labels={HOLIDAY_PART_LABELS}
          value={config.parts}
          onChange={(parts) => props.onChange({ parts })}
        >
          <SettingsSwitchField
            controlId='holiday-greeting'
            checked={config.greeting}
            onCheckedChange={(greeting) => props.onChange({ greeting })}
            label={t('Holiday greeting below the site name')}
            description={t(
              'Tells visitors which holiday the decoration is for.'
            )}
          />
        </SwitchList>
        <SwitchList
          id='holiday-area'
          title={t('Pages')}
          all={HOLIDAY_AREAS}
          labels={HOLIDAY_AREA_LABELS}
          value={config.areas}
          onChange={(areas) => props.onChange({ areas })}
        />
      </div>
    </AdminSection>
  )
}
