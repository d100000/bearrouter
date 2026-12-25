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
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { formatQuotaAsMoney } from '@/features/plans'

import { useDisplayLocale } from '../hooks/use-display-locale'
import type { SubscriptionOverview } from '../types'
import { BalanceUsageControls } from './balance-usage-controls'

export type UpgradeWay = 'wait' | 'balance' | 'upgrade'

/** What to do about a used-up quota. One way is open at a time. */
export function UpgradeWays(props: {
  overview: SubscriptionOverview
  /** Time left until the quota is back, ready to read. */
  refillsIn: string
  value: UpgradeWay
  onChange: (way: UpgradeWay) => void
  /** Left out when there is no higher plan. */
  upgrade?: { summary: string; content: ReactNode }
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const { overview, upgrade } = props
  const ways: {
    value: UpgradeWay
    title: string
    summary: string
    content: ReactNode
  }[] = [
    {
      value: 'wait',
      title: t('Wait until it refills'),
      summary: t('Free, back in {{time}}', { time: props.refillsIn }),
      content: (
        <p className='text-sm text-pretty'>
          {t(
            'Nothing to do. Requests are covered by your plan again as soon as the quota is back.'
          )}
        </p>
      ),
    },
    {
      value: 'balance',
      title: t('Go on with your balance'),
      summary: t('{{amount}} left, pay as you go', {
        amount: formatQuotaAsMoney(overview.balance, { locale }),
      }),
      content: <BalanceUsageControls usage={overview.balance_usage} />,
    },
  ]
  if (upgrade) {
    ways.push({ value: 'upgrade', title: t('Upgrade plan'), ...upgrade })
  }

  return (
    <Accordion
      value={[props.value]}
      onValueChange={(value) => {
        // One of the ways always stays open.
        const [next] = value as UpgradeWay[]
        if (next) props.onChange(next)
      }}
      className='gap-3'
    >
      {ways.map((way) => (
        <AccordionItem
          key={way.value}
          value={way.value}
          className='border-line-strong data-open:border-primary rounded-lg border not-last:border-b'
        >
          <AccordionTrigger className='items-center px-4 py-3'>
            <span className='flex min-w-0 flex-col gap-1'>
              <span className='text-base font-semibold'>{way.title}</span>
              <span className='text-xs tabular-nums'>{way.summary}</span>
            </span>
          </AccordionTrigger>
          <AccordionContent className='px-4 pb-4'>
            {way.content}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
