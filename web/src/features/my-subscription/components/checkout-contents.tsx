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
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { PlanQuotaDeal, type PlanPeriod } from '@/features/plans'
import {
  PlanPerks,
  PlanWindows,
} from '@/features/plans/components/plan-details'
import { PlanModels } from '@/features/plans/components/plan-models'

import { vipQueryOptions } from '../api'
import { useDisplayLocale } from '../hooks/use-display-locale'
import type { Offer } from '../lib/offer'

/** What the money buys, beside the payment where there is room for it. */
export function CheckoutContents(props: { offer: Offer; period: PlanPeriod }) {
  const { t } = useTranslation()
  const { item, description } = props.offer

  if (!item) {
    return (
      <div className='flex flex-col gap-4.5 max-md:hidden'>
        {description && (
          <p className='text-sm text-pretty whitespace-pre-line'>
            {description}
          </p>
        )}
        {description !== undefined && <VipDiscounts />}
      </div>
    )
  }
  return (
    <div className='flex flex-col gap-6 max-md:hidden'>
      <PlanQuotaDeal plan={item.plan} period={props.period} />
      <PlanWindows plan={item.plan} />
      <PlanPerks plan={item.plan} />
      <Accordion className='border-foreground/40 border-y'>
        <AccordionItem value='models'>
          <AccordionTrigger className='**:data-[slot=accordion-trigger-icon]:text-foreground'>
            {t('{{count}} models included', { count: item.model_count })}
          </AccordionTrigger>
          <AccordionContent className='pb-4'>
            <PlanModels key={item.plan.id} item={item} namesOnly />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  )
}

function VipDiscounts() {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const query = useQuery(vipQueryOptions)
  const percent = new Intl.NumberFormat(locale, {
    style: 'percent',
    maximumFractionDigits: 1,
  })

  return (
    <dl className='flex flex-col gap-2.5 text-sm tabular-nums'>
      {(query.data?.discounts ?? []).map((discount) => (
        <div key={discount.model} className='flex justify-between gap-4'>
          <dt className='min-w-0 [overflow-wrap:anywhere]'>{discount.model}</dt>
          <dd className='shrink-0'>
            {t('{{percent}} off', {
              percent: percent.format(1 - discount.ratio),
            })}
          </dd>
        </div>
      ))}
    </dl>
  )
}
