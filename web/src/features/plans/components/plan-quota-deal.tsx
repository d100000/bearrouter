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

import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

import {
  formatQuotaAsMoney,
  getPlanPrice,
  getQuotaSaving,
  PLAN_PERIOD_MONTHS,
} from '../lib/pricing'
import type { Plan, PlanPeriod } from '../types'

type PlanQuotaDealProps = {
  plan: Pick<Plan, 'period_prices' | 'window_month_quota'>
  period: PlanPeriod
  className?: string
}

/** The discount alone, for example 2.8折 or -72%. */
export function PlanQuotaDiscount(props: PlanQuotaDealProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const saving = getQuotaSaving(props.plan, props.period)
  if (!saving) return null
  return (
    <span
      className={cn(
        'inline-block shrink-0 rounded-full border border-current px-2.5 text-xs leading-relaxed font-semibold whitespace-nowrap tabular-nums',
        props.className
      )}
    >
      {t('-{{percent}}%', {
        percent: saving.percent,
        tenths: formatNumber(saving.tenths, locale, {
          maximumFractionDigits: 1,
        }),
      })}
    </span>
  )
}

/** How much quota a month of the plan buys for its price, and the discount. */
export function PlanQuotaDeal(props: PlanQuotaDealProps) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const price = getPlanPrice(props.plan, props.period)
  if (price === null || !getQuotaSaving(props.plan, props.period)) return null
  return (
    <p
      className={cn(
        'text-warning flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold tabular-nums',
        props.className
      )}
    >
      <span>
        {t('{{price}} a month buys {{quota}} of quota', {
          price: formatBillingCurrencyFromUSD(
            price / PLAN_PERIOD_MONTHS[props.period],
            { locale }
          ),
          quota: formatQuotaAsMoney(props.plan.window_month_quota, { locale }),
        })}
      </span>
      <PlanQuotaDiscount plan={props.plan} period={props.period} />
    </p>
  )
}
