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
import { Wrench01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useTranslation } from 'react-i18next'

import { Badge } from '@/components/ui/badge'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { formatLogQuota } from '@/lib/format'
import { cn } from '@/lib/utils'

import { getLogFunding } from '../lib/billing-source'
import { hasToolSurcharge } from '../lib/format'
import type { LogOtherData } from '../types'

interface LogCostDisplayProps {
  quota: number
  other: LogOtherData | null
}

function ToolSurchargeMarker() {
  const { t } = useTranslation()
  const label = t('Includes tool-call surcharge')

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Badge
            variant='warning'
            className='h-5 min-w-5 cursor-help gap-0 rounded-full px-1'
            role='img'
            aria-label={label}
            tabIndex={0}
            data-tool-surcharge-indicator='true'
          >
            <HugeiconsIcon
              icon={Wrench01Icon}
              strokeWidth={2}
              aria-hidden='true'
            />
            <span className='text-xs leading-none font-bold' aria-hidden='true'>
              +
            </span>
          </Badge>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

/** The amount of a request, and below it what paid and why. */
export function LogCostDisplay(props: LogCostDisplayProps) {
  const { t } = useTranslation()
  const funding = getLogFunding(props.other)
  const quota =
    funding?.source === 'subscription'
      ? (props.other?.subscription_consumed ?? props.quota)
      : props.quota

  return (
    <TooltipProvider>
      <div className='flex w-fit min-w-0 flex-col gap-0.5'>
        <div className='flex items-center gap-1.5'>
          <span className='text-foreground whitespace-nowrap tabular-nums'>
            {formatLogQuota(quota)}
          </span>
          {hasToolSurcharge(props.other) ? <ToolSurchargeMarker /> : null}
        </div>
        {funding && (
          <span className='text-muted-foreground flex items-center gap-1.5 text-xs'>
            <span
              aria-hidden='true'
              className={cn(
                'size-1.5 shrink-0 rounded-full',
                funding.source === 'subscription' ? 'bg-primary' : 'bg-warning'
              )}
            />
            <span>
              {[
                t(funding.labelKey),
                funding.reasonKey && t(funding.reasonKey),
                funding.vipDiscount !== undefined &&
                  t('VIP {{percent}}% off', { percent: funding.vipDiscount }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </span>
        )}
      </div>
    </TooltipProvider>
  )
}
