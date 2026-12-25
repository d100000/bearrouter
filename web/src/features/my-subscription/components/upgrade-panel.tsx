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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { SheetDescription, SheetTitle } from '@/components/ui/sheet'
import {
  formatQuotaAsMoney,
  localizedField,
  type PublicPlan,
} from '@/features/plans'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { useNow } from '../hooks/use-now'
import { useOrder } from '../hooks/use-order'
import { usePurchase } from '../hooks/use-purchase'
import { formatDate, formatDuration } from '../lib/format'
import {
  getOrderPlanTitle,
  PAY_LABEL_KEYS,
  WINDOW_USED_UP_KEYS,
} from '../lib/labels'
import { getExhaustedWindow, getQuotaAfterUpgrade } from '../lib/quota-left'
import type {
  CreateOrderResult,
  MySubscription,
  SubscriptionOverview,
} from '../types'
import { OrderProgress } from './order-progress'
import { PayPanel } from './pay-panel'
import { UpgradeOptions } from './upgrade-options'
import { UpgradeWays, type UpgradeWay } from './upgrade-ways'

export type UpgradePanelProps = {
  overview: SubscriptionOverview
  subscription: MySubscription
  /** Higher plans on sale for the period of the subscription. */
  plans: PublicPlan[]
  planId?: number
  onPlanChange: (planId: number) => void
  /** An upgrade that has been ordered; the panel follows its payment. */
  order?: CreateOrderResult
  onOrder: (order: CreateOrderResult | undefined) => void
  onDone: () => void
  /** In a sheet the title and text also name the dialog. */
  isSheet?: boolean
}

/** Upgrading in place. With a used-up quota it also shows the other ways. */
export function UpgradePanel(props: UpgradePanelProps) {
  if (props.order) return <UpgradeOrder {...props} order={props.order} />
  return <UpgradeChoice {...props} />
}

function PanelHead(props: {
  isSheet?: boolean
  title: string
  description: string
}) {
  const Title = props.isSheet ? SheetTitle : 'h3'
  const Description = props.isSheet ? SheetDescription : 'p'

  return (
    <div className='flex flex-col gap-1.5 pe-9'>
      <Title className='type-heading-xs text-pretty'>{props.title}</Title>
      <Description className='text-foreground text-sm text-pretty wrap-break-word break-keep'>
        {props.description}
      </Description>
    </div>
  )
}

function UpgradeChoice(props: UpgradePanelProps) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const now = useNow()
  const { overview, subscription, plans } = props
  const chosen =
    plans.find((item) => item.plan.id === props.planId) ?? plans.at(0)
  const [way, setWay] = useState<UpgradeWay>(chosen ? 'upgrade' : 'balance')
  const purchase = usePurchase({
    target: chosen && {
      action: 'upgrade',
      plan_id: chosen.plan.id,
      period: subscription.period,
    },
    onOrder: props.onOrder,
  })
  const { quote } = purchase
  const exhausted = getExhaustedWindow(subscription.windows, now)

  const options = chosen && (
    <UpgradeOptions
      plans={plans}
      value={chosen}
      period={subscription.period}
      onChange={props.onPlanChange}
      purchase={purchase}
    />
  )
  const usable =
    chosen && getQuotaAfterUpgrade(chosen.plan, subscription.windows)
  let upgradeSummary = t('More quota at once, for the price difference')
  if (usable) {
    upgradeSummary = t('{{amount}} usable at once, for the price difference', {
      amount: formatQuotaAsMoney(usable, { locale }),
    })
  }

  return (
    <>
      <div className='flex min-h-0 flex-1 flex-col gap-4.5 overflow-y-auto overscroll-contain p-4 sm:p-6'>
        {exhausted ? (
          <>
            <PanelHead
              isSheet={props.isSheet}
              title={t(WINDOW_USED_UP_KEYS[exhausted.key])}
              description={
                chosen
                  ? t('Three ways to go on. Pick one.')
                  : t('Two ways to go on. Pick one.')
              }
            />
            <UpgradeWays
              overview={overview}
              refillsIn={formatDuration(exhausted.reset_at - now, t)}
              value={way}
              onChange={setWay}
              upgrade={options && { summary: upgradeSummary, content: options }}
            />
          </>
        ) : (
          <>
            <PanelHead
              isSheet={props.isSheet}
              title={t('Upgrade plan')}
              description={
                chosen
                  ? t(
                      'You pay the difference for the periods you have left. The expiry date stays the same.'
                    )
                  : t('No higher plan is sold for your billing period.')
              }
            />
            {options}
          </>
        )}
      </div>
      {chosen && quote && (!exhausted || way === 'upgrade') && (
        <div className='border-line-strong shrink-0 border-t p-4 sm:px-6'>
          <PayPanel
            purchase={purchase}
            label={t(PAY_LABEL_KEYS.upgrade, {
              plan: localizedField(chosen.plan, 'title', language),
              amount: formatBillingCurrencyFromUSD(quote.amount, { locale }),
            })}
            note={t('Your plan still ends on {{date}}, without renewing.', {
              date: formatDate(quote.new_end, locale),
            })}
          />
        </div>
      )}
    </>
  )
}

function UpgradeOrder(props: UpgradePanelProps & { order: CreateOrderResult }) {
  const { t } = useTranslation()
  const { language, locale } = useDisplayLocale()
  const { subscription } = props
  const { order } = useOrder(props.order.trade_no)
  const isDone = order?.status === 'success'

  return (
    <div className='flex flex-col gap-6 overflow-y-auto p-4 sm:p-6'>
      <PanelHead
        isSheet={props.isSheet}
        title={
          isDone
            ? t('Upgraded to {{plan}}', {
                plan: getOrderPlanTitle(order, language),
              })
            : t('Upgrade plan')
        }
        description={
          isDone
            ? t(
                'You can send your request again. Your plan still ends on {{date}}.',
                { date: formatDate(subscription.end_time, locale) }
              )
            : t('The higher plan applies as soon as the payment arrives.')
        }
      />
      {isDone ? (
        <Button variant='outline' onClick={props.onDone}>
          {t('Done')}
        </Button>
      ) : (
        <OrderProgress
          order={order}
          placed={props.order}
          onChooseAgain={() => props.onOrder(undefined)}
        />
      )}
    </div>
  )
}
