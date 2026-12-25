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
import { HolidayPile } from '@/features/holiday'

import type { RankingPeriod } from '../types'

const PERIODS: { id: RankingPeriod; labelKey: string }[] = [
  { id: 'today', labelKey: 'Today' },
  { id: 'week', labelKey: 'Week' },
  { id: 'month', labelKey: 'Month' },
  { id: 'year', labelKey: 'Year' },
]

type RankingsHeroProps = {
  period: RankingPeriod
  onPeriodChange: (period: RankingPeriod) => void
  /** Say so when generated sample data is part of the figures. */
  includesSample: boolean
}

export function RankingsHero(props: RankingsHeroProps) {
  const { t } = useTranslation()

  return (
    <section className='flex flex-col gap-9'>
      <div className='flex flex-col gap-3'>
        <h1 className='type-heading-sm relative'>
          <HolidayPile kind='text' />
          {t('Model heat')}
        </h1>
        <p className='type-body max-w-160'>
          {t(
            'Which models are popular right now. Heat is a relative score for comparing models, not a count of real usage.'
          )}
        </p>
        {props.includesSample && (
          <p className='text-muted-foreground text-xs'>
            {t('Includes sample data.')}
          </p>
        )}
      </div>
      <Tabs
        value={props.period}
        onValueChange={(value) => props.onPeriodChange(value as RankingPeriod)}
      >
        <TabsList variant='line' aria-label={t('Period')}>
          {PERIODS.map((period) => (
            <TabsTrigger key={period.id} value={period.id}>
              {t(period.labelKey)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </section>
  )
}
