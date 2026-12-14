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
import { z } from 'zod'

export function trafficConfigSchema(t: TFunction) {
  const limitError = t(
    'Enter a number from 0 to 1,000,000 with up to 3 decimal places.'
  )
  const dayError = t('Enter a day from 1 to 31.')
  const warningError = t('Enter a whole number from 1 to 99.')
  return z
    .object({
      limit_gb: z
        .number({ error: limitError })
        .refine(
          (value) =>
            value >= 0 &&
            value <= 1_000_000 &&
            Number(value.toFixed(3)) === value,
          limitError
        ),
      upload: z.boolean(),
      download: z.boolean(),
      reset_day: z
        .number({ error: dayError })
        .int(dayError)
        .min(1, dayError)
        .max(31, dayError),
      reset_time: z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/, t('Enter a time in HH:mm format.')),
      utc_offset_minutes: z.number().min(-720).max(840).multipleOf(15),
      warning_percent: z
        .number({ error: warningError })
        .int(warningError)
        .min(1, warningError)
        .max(99, warningError),
      notify: z.boolean(),
    })
    .refine((value) => value.upload || value.download, {
      path: ['download'],
      message: t('Select at least one direction'),
    })
}

export type TrafficConfig = z.infer<ReturnType<typeof trafficConfigSchema>>

export function utcOffset(minutes: number): string {
  const absolute = Math.abs(minutes)
  const hours = String(Math.floor(absolute / 60)).padStart(2, '0')
  const remainder = String(absolute % 60).padStart(2, '0')
  return `UTC${minutes < 0 ? '-' : '+'}${hours}:${remainder}`
}
