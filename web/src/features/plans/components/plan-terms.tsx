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

import { getPaymentIcon } from '@/features/wallet/lib'
import { PAYMENT_METHOD_NAMES } from '@/features/wallet/lib/billing'
import { cn } from '@/lib/utils'

import { getListPrice } from '../lib/pricing'
import type { PlanPeriod, PublicPlan } from '../types'

/** What to know before paying: how it ends, and the ways to pay. */
export function PlanTerms(props: {
  item: PublicPlan
  period: PlanPeriod
  className?: string
}) {
  const { t } = useTranslation()
  const methods = (props.item.payment_methods ?? []).map((method) => {
    const type = method.type.replace(/^epay:/, '')
    return { type, name: t(PAYMENT_METHOD_NAMES[type] ?? method.name) }
  })

  return (
    <div className={cn('flex flex-col gap-2 text-xs', props.className)}>
      <p className='text-pretty'>
        {t('Subscriptions cannot be downgraded or refunded.')}
      </p>
      {getListPrice(props.item.plan, props.period) !== null && (
        <p className='text-pretty'>
          {t(
            'The struck price is what the same quota costs when you pay as you go.'
          )}
        </p>
      )}
      {methods.length > 0 && (
        <ul
          aria-label={t('Payment methods')}
          className='flex flex-wrap gap-x-5 gap-y-1.5 md:justify-center'
        >
          {methods.map((method) => (
            <li key={method.type} className='flex items-center gap-1.5'>
              <span aria-hidden='true' className='flex size-4 shrink-0'>
                {getPaymentIcon(
                  method.type === 'balance' ? undefined : method.type,
                  'size-4'
                )}
              </span>
              {method.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
