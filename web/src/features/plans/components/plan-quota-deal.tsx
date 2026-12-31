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

import { localizedField } from '../lib/localized'
import {
  formatQuotaAsMoney,
  getListPrice,
  getPlanPrice,
  getQuotaMultiple,
  getQuotaSaving,
  PLAN_PERIOD_MONTHS,
} from '../lib/pricing'
import type { Plan, PlanPeriod } from '../types'

type PlanQuotaDealProps = {
  plan: Pick<Plan, 'period_prices' | 'window_month_quota'>
  period: PlanPeriod
  className?: string
}

/** What the same quota costs as you go, struck through beside the price. */
export function PlanListPrice(
  props: PlanQuotaDealProps & {
    /** Only the amount, where there is no room to name it. */
    bare?: boolean
  }
) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const listPrice = getListPrice(props.plan, props.period)
  if (listPrice === null) return null
  return (
    <span className={cn('whitespace-nowrap tabular-nums', props.className)}>
      <span className={props.bare ? 'sr-only' : undefined}>
        {t('Pay as you go')}{' '}
      </span>
      <s className={props.bare ? undefined : 'ms-1 text-xl font-semibold'}>
        {formatBillingCurrencyFromUSD(listPrice, { locale })}
      </s>
    </span>
  )
}

/** The discount alone, for example 2.8折 or -72%. */
export function PlanQuotaDiscount(
  props: PlanQuotaDealProps & {
    /** Filled, where it stands beside a large price. */
    strong?: boolean
  }
) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const saving = getQuotaSaving(props.plan, props.period)
  if (!saving) return null
  return (
    <span
      className={cn(
        'inline-block shrink-0 rounded-full border font-semibold whitespace-nowrap tabular-nums',
        props.strong
          ? 'bg-warning text-warning-foreground border-transparent px-3.5 py-0.5 text-xl leading-snug'
          : 'border-current px-2.5 text-xs leading-relaxed',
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

/** What a higher plan holds more, for example 4× the quota of Plus. */
export function PlanQuotaMultiple(props: {
  plan: Plan
  /** All the plans on offer; the lowest of them is the measure. */
  plans: readonly Plan[]
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const multiple = getQuotaMultiple(props.plan, props.plans)
  if (!multiple) return null
  return (
    <span className={props.className}>
      {t('{{times}}× the quota of {{plan}}', {
        times: formatNumber(multiple.times, toIntlLocale(language), {
          maximumFractionDigits: 1,
        }),
        plan: localizedField(multiple.base, 'title', language),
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

/** The quota of a month and its discount, where the price stands beside it. */
export function PlanMonthQuota(
  props: PlanQuotaDealProps & {
    /** Says what is saved in money: the discount stands somewhere else. */
    amount?: boolean
  }
) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const quota = props.plan.window_month_quota
  const price = getPlanPrice(props.plan, props.period)
  const listPrice = getListPrice(props.plan, props.period)
  return (
    <span
      className={cn(
        'text-warning flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold tabular-nums',
        props.className
      )}
    >
      {quota > 0
        ? t('{{amount}} of quota a month', {
            amount: formatQuotaAsMoney(quota, { locale }),
          })
        : t('Unlimited')}
      {!props.amount && (
        <PlanQuotaDiscount plan={props.plan} period={props.period} />
      )}
      {props.amount && price !== null && listPrice !== null && (
        <span>
          {t('Save {{amount}}', {
            amount: formatBillingCurrencyFromUSD(listPrice - price, { locale }),
          })}
        </span>
      )}
    </span>
  )
}
