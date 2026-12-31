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

import { ErrorState } from '@/components/error-state'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import {
  formatQuotaAsMoney,
  getPlanPrice,
  localizedField,
  PLAN_PERIOD_UNIT_KEYS,
  type Plan,
  type PlanPeriod,
  type PublicPlan,
} from '@/features/plans'
import {
  PlanPerks,
  PlanWindows,
} from '@/features/plans/components/plan-details'
import { PlanModels } from '@/features/plans/components/plan-models'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { getServerErrorMessage } from '@/lib/server-error-message'

import { useDisplayLocale } from '../hooks/use-display-locale'
import type { Purchase } from '../hooks/use-purchase'
import { PaymentMethodPicker } from './payment-method-picker'

/** The higher plans, how to pay, and what the chosen one holds. */
export function UpgradeOptions(props: {
  plans: PublicPlan[]
  value: PublicPlan
  period: PlanPeriod
  onChange: (planId: number) => void
  purchase: Purchase
}) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const { purchase, value } = props
  const { quote, quoteQuery } = purchase
  const formatQuota = (quota: number) =>
    quota > 0 ? formatQuotaAsMoney(quota, { locale }) : t('Unlimited')
  const formatPlanPrice = (plan: Plan) =>
    formatBillingCurrencyFromUSD(getPlanPrice(plan, props.period) ?? 0, {
      locale,
    })

  return (
    <div className='flex flex-col gap-6'>
      <RadioGroup
        value={String(value.plan.id)}
        onValueChange={(planId) => props.onChange(Number(planId))}
        disabled={purchase.isPaying}
        aria-label={t('Upgrade to')}
        className='gap-0 border-b'
      >
        {props.plans.map(({ plan }) => (
          <Label
            key={plan.id}
            className='flex items-center gap-3 border-t py-3 text-sm font-normal'
          >
            <span className='flex min-w-0 flex-1 flex-col gap-1'>
              <span className='text-base font-semibold break-words'>
                {localizedField(plan, 'title', language)}
              </span>{' '}
              <span className='flex flex-wrap gap-x-3 gap-y-0.5 text-xs tabular-nums'>
                <span>
                  {t('Every 5 hours')} {formatQuota(plan.window_5h_quota)}
                </span>
                <span>
                  {t('Every month')} {formatQuota(plan.window_month_quota)}
                </span>
              </span>
            </span>{' '}
            <span className='shrink-0 text-end tabular-nums'>
              {formatPlanPrice(plan)}{' '}
              <span className='text-xs'>
                {t(PLAN_PERIOD_UNIT_KEYS[props.period])}
              </span>
            </span>
            <RadioGroupItem value={String(plan.id)} />
          </Label>
        ))}
      </RadioGroup>

      {quoteQuery.isPending && <Skeleton className='h-40 w-full' />}
      {quoteQuery.isError && !quote && (
        <ErrorState
          className='min-h-40'
          title={t('This purchase is not available')}
          description={getServerErrorMessage(quoteQuery.error)}
          onRetry={() => void quoteQuery.refetch()}
        />
      )}
      {quote && (
        <PaymentMethodPicker
          quote={quote}
          value={purchase.method}
          onChange={purchase.setMethod}
          disabled={purchase.isPaying}
        />
      )}

      <section className='flex flex-col gap-4.5'>
        <h4 className='text-base font-semibold'>
          {t('Included in {{plan}}', {
            plan: localizedField(value.plan, 'title', language),
          })}
        </h4>
        <PlanWindows plan={value.plan} />
        <PlanPerks plan={value.plan} />
        <PlanModels key={value.plan.id} item={value} namesOnly />
      </section>
    </div>
  )
}
