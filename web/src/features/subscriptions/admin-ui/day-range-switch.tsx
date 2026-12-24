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

import { OptionTabs } from './option-tabs'

const REPORT_DAYS = [7, 30, 90] as const
export type ReportDays = (typeof REPORT_DAYS)[number]

/** The 7 / 30 / 90-day switch above a report. */
export function DayRangeSwitch(props: {
  value: ReportDays
  onChange: (days: ReportDays) => void
}) {
  const { t } = useTranslation()
  return (
    <OptionTabs
      aria-label={t('Time range')}
      value={String(props.value)}
      onChange={(value) => props.onChange(Number(value) as ReportDays)}
      options={REPORT_DAYS.map((days) => ({
        value: String(days),
        label: t('{{count}} days', { count: days }),
      }))}
    />
  )
}
