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

import { Button } from '@/components/ui/button'
import { toIntlLocale } from '@/i18n/languages'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { cn } from '@/lib/utils'

import { useSelectPlan } from '../hooks/use-select-plan'
import type { PlanChoice } from '../lib/choice'
import { localizedField } from '../lib/localized'
import { PLAN_PERIOD_MONTHS } from '../lib/pricing'

/** Leads to the checkout, or says why the plan cannot be bought. */
export function PlanOrderButton(props: {
  choice: PlanChoice
  /** A view has one filled button; the others are outlined. */
  variant?: 'default' | 'outline'
  /** For the narrow bar of a phone, where the plan is named beside it. */
  short?: boolean
  className?: string
}) {
  const { t, i18n } = useTranslation()
  const selectPlan = useSelectPlan()
  const language = i18n.resolvedLanguage || i18n.language
  const { action, item, period, price } = props.choice
  const title = localizedField(item.plan, 'title', language)

  if (action === 'none' || price === null) {
    return (
      <p className='text-sm'>
        {price === null
          ? t('Not offered for this billing period')
          : t('Downgrades are not supported')}
      </p>
    )
  }
  let label = t('Go to payment')
  if (action === 'renew') label = t('Renew')
  else if (action === 'upgrade') label = t('Upgrade')
  else if (!props.short) {
    // Only a new plan costs its list price: the rest is settled at checkout.
    const amount = formatBillingCurrencyFromUSD(price, {
      locale: toIntlLocale(language),
    })
    label = `${t('Get {{plan}}', { plan: title })} · ${amount}`
  }
  return (
    <Button
      variant={props.variant}
      className={cn(
        'h-auto min-h-13 py-2 whitespace-normal',
        props.short && 'min-w-34',
        props.className
      )}
      aria-label={label.includes(title) ? undefined : `${label} ${title}`}
      onClick={() => selectPlan(item.plan, period)}
    >
      {label}
    </Button>
  )
}

/** What the chosen period comes to a month, or what else to know about it. */
export function PlanPriceNote(props: { choice: PlanChoice }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const { choice } = props
  const months = PLAN_PERIOD_MONTHS[choice.period]
  const format = (amount: number) =>
    formatBillingCurrencyFromUSD(amount, { locale })

  if (choice.action === 'upgrade') {
    return t('You only pay the difference to your current plan.')
  }
  if (choice.price === null) return t('Not offered for this billing period')
  if (months === 1) return t('Paid once, for one month')
  const perMonth = t('About {{price}} per month', {
    price: format(choice.price / months),
  })
  if (choice.saving <= 0) return perMonth
  return (
    <>
      {perMonth}
      <span className='text-warning ms-3 font-semibold'>
        {t('Save {{amount}}', { amount: format(choice.saving) })}
      </span>
    </>
  )
}
