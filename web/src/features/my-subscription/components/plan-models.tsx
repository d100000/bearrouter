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

import type { MySubscription } from '../types'
import { Section } from './stat'

const COLLAPSED_COUNT = 24

/** The models the subscription quota can be spent on. */
export function PlanModels(props: { subscription: MySubscription }) {
  const { t } = useTranslation()
  const [showAll, setShowAll] = useState(false)
  const models = props.subscription.models ?? []
  const visible = showAll ? models : models.slice(0, COLLAPSED_COUNT)

  return (
    <Section
      title={t('Models in your plan')}
      description={
        props.subscription.all_models
          ? t('Your plan covers every model that supports subscription quota.')
          : t('Other models are billed from your balance.')
      }
    >
      {models.length > 0 && (
        <ul className='grid grid-cols-1 gap-x-9 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3'>
          {visible.map((model) => (
            <li key={model} className='text-silver-mist min-w-0 break-all'>
              {model}
            </li>
          ))}
        </ul>
      )}
      {models.length > COLLAPSED_COUNT && (
        <div>
          <Button variant='outline' onClick={() => setShowAll(!showAll)}>
            {showAll
              ? t('Show fewer')
              : t('Show all {{count}} models', { count: models.length })}
          </Button>
        </div>
      )}
    </Section>
  )
}
