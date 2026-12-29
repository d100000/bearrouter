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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import {
  PlanCards,
  publicPlansQueryOptions,
  useSelectPlan,
} from '@/features/plans'

/**
 * The plans on sale by name, price and one sentence each; what they include
 * is on the page of the plans. Hidden while there is nothing on sale: an empty
 * price list helps nobody.
 */
export function HomePlans() {
  const { t } = useTranslation()
  const plansQuery = useQuery(publicPlansQueryOptions)
  const selectPlan = useSelectPlan()
  const plans = plansQuery.data ?? []

  if (plans.length === 0) return null

  return (
    <section className='mx-auto w-full max-w-(--public-width) px-4 md:px-9'>
      <AnimateInView threshold={0.05} className='flex flex-col gap-12'>
        <div className='flex flex-wrap items-end justify-between gap-x-9 gap-y-3'>
          <h2 className='type-heading-lg relative'>
            <HolidayPile kind='text' />
            {t('Plans and pricing')}
          </h2>
          <Link
            to='/plans'
            className='type-eyebrow text-warning py-3 underline-offset-4 hover:underline'
          >
            {t('All plans compared')}
          </Link>
        </div>
        <PlanCards plans={plans} compact backed onSelect={selectPlan} />
      </AnimateInView>
    </section>
  )
}
