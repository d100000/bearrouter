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

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import {
  getSubscriptionFilterLabels,
  SUBSCRIPTION_FILTERS,
  type SubscriptionFilter,
} from '../constants'

/** Text switch for how a model is paid for. */
export function SubscriptionFilterTabs(props: {
  value: SubscriptionFilter
  onChange: (value: SubscriptionFilter) => void
  /** Subscribers can also filter by what their own plan covers. */
  hasSubscription: boolean
}) {
  const { t } = useTranslation()
  const labels = getSubscriptionFilterLabels(t)
  const filters = SUBSCRIPTION_FILTERS.filter(
    (filter) =>
      props.hasSubscription || (filter !== 'mine' && filter !== 'upgrade')
  )

  return (
    <Tabs
      value={props.value}
      onValueChange={(value) => props.onChange(value as SubscriptionFilter)}
      className='max-w-full min-w-0'
    >
      <TabsList
        variant='line'
        aria-label={t('How a model is paid for')}
        className='max-w-full justify-start overflow-x-auto'
      >
        {filters.map((filter) => (
          <TabsTrigger key={filter} value={filter} className='flex-none'>
            {labels[filter]}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
