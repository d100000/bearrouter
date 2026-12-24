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

import type { SubscriptionWindow } from '@/features/plans'

/** Calendar date of a unix timestamp in seconds. */
export function formatDate(timestamp: number, locale?: string): string {
  if (timestamp <= 0) return '–'
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    timestamp * 1000
  )
}

/** Date and time of a unix timestamp in seconds. */
export function formatDateTime(timestamp: number, locale?: string): string {
  if (timestamp <= 0) return '–'
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp * 1000)
}

/** A `YYYY-MM-DD` day as a short date, without moving it between time zones. */
export function formatDay(day: string, locale?: string): string {
  const date = new Date(`${day}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return day
  return new Intl.DateTimeFormat(locale, {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

/** Time left in its two largest units, rounded up so it never shows zero. */
export function formatDuration(seconds: number, t: TFunction): string {
  const totalMinutes = Math.max(1, Math.ceil(seconds / 60))
  const days = Math.floor(totalMinutes / 1440)
  const hours = Math.floor((totalMinutes % 1440) / 60)
  const minutes = totalMinutes % 60
  if (days > 0) return t('{{days}}d {{hours}}h', { days, hours })
  if (hours > 0) return t('{{hours}}h {{minutes}}m', { hours, minutes })
  return t('{{minutes}}m', { minutes })
}

/** The line under a quota window that says when it is full again. */
export function getResetText(
  window: SubscriptionWindow,
  now: number,
  t: TFunction
): string {
  if (window.reset_at <= 0) return t('Starts with your next request')
  const seconds = window.reset_at - now
  if (seconds <= 0) return t('Resetting now')
  return t('Resets in {{time}}', { time: formatDuration(seconds, t) })
}
