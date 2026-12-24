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

export type SubscriptionBadgeKind = 'eligible' | 'balance' | 'mine' | 'upgrade'

const BADGE_CONFIG: Record<
  SubscriptionBadgeKind,
  { labelKey: string; dot: string; text: string }
> = {
  eligible: {
    labelKey: 'Plan eligible',
    dot: 'bg-primary',
    text: 'text-silver-mist',
  },
  balance: {
    labelKey: 'Balance only',
    dot: 'bg-warning',
    text: 'text-silver-mist',
  },
  mine: {
    labelKey: 'In your plan',
    dot: 'bg-primary',
    text: 'text-foreground',
  },
  upgrade: {
    labelKey: 'Available after upgrade',
    dot: 'bg-ash-gray',
    text: 'text-muted-foreground',
  },
}

/** How a model is paid for: a coloured dot and a word, never colour alone. */
export function SubscriptionBadge(props: {
  kind: SubscriptionBadgeKind
  className?: string
}) {
  const { t } = useTranslation()
  const config = BADGE_CONFIG[props.kind]

  return (
    <span
      data-slot='subscription-badge'
      data-kind={props.kind}
      className={cn(
        'inline-flex w-fit shrink-0 items-center gap-1.5 text-xs leading-normal whitespace-nowrap',
        config.text,
        props.className
      )}
    >
      <span
        aria-hidden='true'
        className={cn('size-1.5 shrink-0 rounded-full', config.dot)}
      />
      {t(config.labelKey)}
    </span>
  )
}
