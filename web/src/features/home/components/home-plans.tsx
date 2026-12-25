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

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import {
  PlanCards,
  publicPlansQueryOptions,
  useSelectPlan,
} from '@/features/plans'

/** Hidden while there is nothing on sale: an empty price list helps nobody. */
export function HomePlans() {
  const { t } = useTranslation()
  const plansQuery = useQuery(publicPlansQueryOptions)
  const selectPlan = useSelectPlan()
  const plans = plansQuery.data ?? []

  if (plans.length === 0) return null

  return (
    <section className='mx-auto w-full max-w-7xl px-4 md:px-9'>
      <AnimateInView threshold={0.05} className='flex flex-col gap-12'>
        <div className='flex flex-col items-start'>
          <p className='type-eyebrow text-warning'>{t('Smaller bills')}</p>
          <h2 className='type-heading-lg relative mt-6'>
            <HolidayPile kind='text' />
            {t('Plans and pricing')}
          </h2>
          <p className='type-body mt-6 max-w-160'>
            {t(
              'One fixed price per period. You decide whether your balance takes over when your quota runs out, and how much it may spend a day.'
            )}
          </p>
        </div>
        <PlanCards plans={plans} compact onSelect={selectPlan} />
      </AnimateInView>
    </section>
  )
}
