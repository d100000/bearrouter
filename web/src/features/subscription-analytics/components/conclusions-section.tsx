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

import { StatusBadge } from '@/components/status-badge'
import { AdminSection } from '@/features/subscriptions/admin-ui'

import { getConclusionLevels, getConclusionText } from '../lib/conclusions'
import type { Conclusion } from '../types'

export function ConclusionsSection(props: { conclusions: Conclusion[] }) {
  const { t } = useTranslation()
  const levels = getConclusionLevels(t)
  return (
    <AdminSection title={t('Conclusions')}>
      {props.conclusions.length === 0 ? (
        <p className='text-muted-foreground text-sm'>
          {t('Nothing to report')}
        </p>
      ) : (
        <ul className='divide-border divide-y'>
          {props.conclusions.map((item) => (
            <li
              // The same rule may fire for several plans.
              key={`${item.code}-${JSON.stringify(item.params)}`}
              className='flex flex-col gap-1 py-3 sm:flex-row sm:items-baseline sm:gap-6'
            >
              <StatusBadge
                {...levels[item.level]}
                copyable={false}
                className='w-28 shrink-0'
              />
              <span className='min-w-0'>{getConclusionText(t, item)}</span>
            </li>
          ))}
        </ul>
      )}
    </AdminSection>
  )
}
