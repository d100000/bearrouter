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
import { ChevronDown } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'

import { localizedField } from '../lib/localized'
import type { PublicPlan } from '../types'

/** Usable models plan by plan, folded away; the narrow-screen layout. */
export function PlanModelList(props: { plans: PublicPlan[] }) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language

  return (
    <section aria-label={t('Usable models')} className='flex flex-col'>
      {props.plans.map((item) => (
        <Collapsible key={item.plan.id} className='border-b'>
          <CollapsibleTrigger className='group flex min-h-14 w-full items-center justify-between gap-4 text-start text-sm'>
            <span>
              {t('Models in {{plan}}', {
                plan: localizedField(item.plan, 'title', language),
              })}
            </span>
            <ChevronDown
              aria-hidden='true'
              className='text-muted-foreground size-4 shrink-0 transition-transform group-data-[panel-open]:rotate-180'
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className='text-silver-mist flex flex-col gap-1.5 pb-6 text-sm break-words'>
              {item.models.map((model) => (
                <li key={model}>{model}</li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>
      ))}
    </section>
  )
}
