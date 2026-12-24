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

import { Progress } from '@/components/ui/progress'
import { formatQuotaAsMoney, type SubscriptionWindow } from '@/features/plans'

import { useDisplayLocale } from '../hooks/use-display-locale'
import { useNow } from '../hooks/use-now'
import { getResetText } from '../lib/format'
import { WINDOW_LABEL_KEYS } from '../lib/labels'

/** The rolling quota windows side by side: share used, amounts, reset time. */
export function QuotaWindows(props: { windows: SubscriptionWindow[] }) {
  const now = useNow()

  return (
    <div className='grid grid-cols-1 gap-x-12 gap-y-9 md:grid-cols-3'>
      {props.windows.map((window) => (
        <QuotaWindow key={window.key} window={window} now={now} />
      ))}
    </div>
  )
}

function QuotaWindow(props: { window: SubscriptionWindow; now: number }) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const { window } = props
  const label = t(WINDOW_LABEL_KEYS[window.key])
  const used = formatQuotaAsMoney(window.used, { locale })

  if (window.limit <= 0) {
    return (
      <div className='flex min-w-0 flex-col gap-3'>
        <p className='type-label'>{label}</p>
        <p className='type-figure'>{t('Unlimited')}</p>
        <p className='text-muted-foreground text-xs tabular-nums'>
          {t('{{amount}} used', { amount: used })}
        </p>
      </div>
    )
  }

  // Rounded down: a window with something left must not read as 100%.
  const percent = Math.min(100, Math.floor(window.ratio * 100))
  const percentText = new Intl.NumberFormat(locale, {
    style: 'percent',
  }).format(percent / 100)

  return (
    <div className='flex min-w-0 flex-col gap-3'>
      <p className='type-label'>{label}</p>
      <p className='type-figure'>{percentText}</p>
      <Progress value={percent} tone='quota' aria-label={label} />
      <div className='text-muted-foreground flex flex-wrap justify-between gap-x-3 gap-y-1 text-xs tabular-nums'>
        <span>
          {used} / {formatQuotaAsMoney(window.limit, { locale })}
        </span>
        <span>{getResetText(window, props.now, t)}</span>
      </div>
    </div>
  )
}
