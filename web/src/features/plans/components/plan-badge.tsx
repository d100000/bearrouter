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

import { cn } from '@/lib/utils'

import { localizedField } from '../lib/localized'
import type { LocalizedContent } from '../types'

/** A plan name in the interface language. */
export function PlanBadge(props: {
  source: { title: string; i18n?: LocalizedContent | null }
  className?: string
}) {
  const { i18n } = useTranslation()

  return (
    <span
      data-slot='plan-badge'
      className={cn(
        'border-line-strong text-foreground inline-flex h-6 w-fit max-w-full min-w-0 items-center rounded-full border px-2.5 text-xs leading-none',
        props.className
      )}
    >
      <span className='truncate leading-normal'>
        {localizedField(
          props.source,
          'title',
          i18n.resolvedLanguage || i18n.language
        )}
      </span>
    </span>
  )
}
