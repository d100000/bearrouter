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
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { toIntlLocale } from '@/i18n/languages'
import {
  formatBillingCurrencyFromUSD,
  getCurrencyDisplay,
} from '@/lib/currency'
import { formatNumber } from '@/lib/format'

/**
 * Formatters of the subscription admin pages, bound to the interface language.
 * Amounts follow the site's display currency and are never shown as tokens.
 */
export function createAdminFormat(language: string) {
  const locale = toIntlLocale(language)
  const usd = (amount: number | null | undefined) =>
    formatBillingCurrencyFromUSD(amount, { locale })
  return {
    language,
    locale,
    number: (value: number | null | undefined) => formatNumber(value, locale),
    /** An amount in US dollars. */
    usd,
    /** Internal quota units, shown as money. */
    quota: (units: number | null | undefined) =>
      units == null
        ? '-'
        : usd(units / getCurrencyDisplay().config.quotaPerUnit),
    /** A share from 0 to 1. */
    share: (ratio: number | null | undefined) =>
      ratio == null || Number.isNaN(ratio)
        ? '-'
        : new Intl.NumberFormat(locale, {
            style: 'percent',
            maximumFractionDigits: 1,
          }).format(ratio),
    /** Unix seconds as a date. */
    date: (seconds: number | null | undefined) =>
      seconds
        ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
            seconds * 1000
          )
        : '-',
    /** Unix seconds as a date with hours and minutes. */
    dateTime: (seconds: number | null | undefined) =>
      seconds
        ? new Intl.DateTimeFormat(locale, {
            dateStyle: 'medium',
            timeStyle: 'short',
          }).format(seconds * 1000)
        : '-',
    /** A `YYYY-MM-DD` day of the site's time zone, shortened for an axis. */
    day: (day: string) => {
      const date = new Date(`${day}T00:00:00Z`)
      return Number.isNaN(date.getTime())
        ? day
        : new Intl.DateTimeFormat(locale, {
            month: 'short',
            day: 'numeric',
            timeZone: 'UTC',
          }).format(date)
    },
  }
}

export type AdminFormat = ReturnType<typeof createAdminFormat>

export function useAdminFormat(): AdminFormat {
  const { i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  return useMemo(() => createAdminFormat(language), [language])
}
