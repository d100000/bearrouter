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

import { HolidayCountdown } from '@/features/holiday'
import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import type { PlanChoice } from '../lib/choice'
import { getLowestMonthlyPrice } from '../lib/pricing'
import type { PublicPlan } from '../types'
import { PlanOrderButton } from './plan-order'

/**
 * A reason to start while the holiday lasts, next to its countdown. The prices
 * stay after the holiday, so nothing here may say that they end with it.
 */
export function PlanHoliday(props: {
  plans: PublicPlan[]
  choice: PlanChoice
  /** Leave the button out where one is always in view, as on a phone. */
  short?: boolean
}) {
  const { t, i18n } = useTranslation()
  const lowest = getLowestMonthlyPrice(props.plans.map((item) => item.plan))
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)

  return (
    <HolidayCountdown
      headline={t('Take the holiday to build what you have been putting off')}
      note={
        lowest === null || props.short
          ? undefined
          : t('From {{price}} a month, on as soon as the payment arrives', {
              price: formatBillingCurrencyFromUSD(lowest, { locale }),
            })
      }
      action={
        !props.short &&
        props.choice.action !== 'none' && (
          <PlanOrderButton choice={props.choice} variant='outline' />
        )
      }
    />
  )
}
