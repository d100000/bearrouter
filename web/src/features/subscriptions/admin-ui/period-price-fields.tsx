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
import { useFormContext } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { PLAN_PERIOD_LABEL_KEYS, PLAN_PERIODS } from '@/features/plans'

/** Month, quarter and year price in USD, each with its own sale switch. */
export function PeriodPriceFields() {
  const { t } = useTranslation()
  const { control } = useFormContext()
  return (
    <div className='grid gap-4 sm:grid-cols-3'>
      {PLAN_PERIODS.map((period) => {
        const label = t(PLAN_PERIOD_LABEL_KEYS[period])
        return (
          <FormField
            key={period}
            control={control}
            name={`period_prices.${period}.price`}
            render={({ field }) => (
              <FormItem>
                <div className='flex items-center justify-between gap-2'>
                  <FormLabel>{label} (USD)</FormLabel>
                  <FormField
                    control={control}
                    name={`period_prices.${period}.enabled`}
                    render={({ field: enabled }) => (
                      <Switch
                        checked={enabled.value}
                        onCheckedChange={enabled.onChange}
                        aria-label={t('Sell: {{period}}', { period: label })}
                      />
                    )}
                  />
                </div>
                <FormControl>
                  <Input {...field} type='number' min={0} step='0.01' />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )
      })}
    </div>
  )
}
