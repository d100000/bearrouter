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

import { getLobeIcon } from '@/lib/lobe-icon'

import { formatHeat } from '../lib/format'
import type { ModelRanking } from '../types'
import { ModelLink, VendorLink } from './entity-links'
import { GrowthText } from './growth-text'

/** Ranked models: a large grey rank, the name, and a thin line for its heat. */
export function ModelLeaderboard(props: { rows: ModelRanking[] }) {
  const { t } = useTranslation()
  const maxHeat = Math.max(1, ...props.rows.map((row) => row.total_tokens))

  return (
    <ol className='border-t'>
      {props.rows.map((row) => (
        <li
          key={row.model_name}
          className='grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-x-4 border-b py-4 md:grid-cols-[6rem_minmax(0,1fr)_auto] md:gap-x-6'
        >
          <span className='type-heading text-muted-foreground tabular-nums'>
            {row.rank}
          </span>
          <div className='flex min-w-0 flex-col gap-2'>
            <div className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5'>
              <div className='flex min-w-0 items-center gap-3'>
                <span aria-hidden='true' className='shrink-0'>
                  {getLobeIcon(row.vendor_icon, 20)}
                </span>
                <ModelLink
                  modelName={row.model_name}
                  className='type-heading-2xs min-w-0 [overflow-wrap:anywhere]'
                />
              </div>
              <VendorLink
                vendor={row.vendor}
                className='text-muted-foreground text-sm'
              />
            </div>
            <div aria-hidden='true' className='h-px w-full'>
              <div
                className='bg-primary h-0.5 rounded-full'
                style={{ width: `${(row.total_tokens / maxHeat) * 100}%` }}
              />
            </div>
          </div>
          <div className='text-end'>
            <p className='text-lg tabular-nums'>
              <span className='sr-only'>{t('Heat')} </span>
              {formatHeat(row.total_tokens)}
            </p>
            <GrowthText value={row.growth_pct} className='text-xs' />
          </div>
        </li>
      ))}
    </ol>
  )
}
