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
import { ChevronRight } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import type { OwnSubscription, PlanSummary } from '@/features/plans'
import { getLobeIcon } from '@/lib/lobe-icon'

import { parseTags } from '../lib/filters'
import type { PricingModel, TokenUnit } from '../types'
import { ModelBillingModeBadge } from './model-billing-mode-badge'
import { ModelPerfBadge, type ModelPerfBadgeData } from './model-perf-badge'
import { ModelPlanInfo } from './model-plan-info'
import { ModelPriceSummary } from './model-price-summary'
import { ModelVipPrice } from './model-vip-price'

export interface ModelCardProps {
  model: PricingModel
  onClick: (modelName: string) => void
  priceRate?: number
  usdExchangeRate?: number
  tokenUnit?: TokenUnit
  showRechargePrice?: boolean
  selectedGroup?: string
  perf?: ModelPerfBadgeData
  /** Plans on sale. Left out, the row says nothing about plans. */
  plans?: PlanSummary[]
  ownSubscription?: OwnSubscription | null
  /** Groups are a matter for administrators only. */
  showGroups?: boolean
}

/** A labelled list cut to its first entries, with the rest in the tooltip. */
function MetaList(props: { label: string; items: string[]; limit: number }) {
  const rest = props.items.slice(props.limit)

  return (
    <div
      role='group'
      aria-label={props.label}
      className='flex min-w-0 items-baseline gap-1.5'
    >
      <span className='shrink-0'>{props.label}</span>
      <span
        className='text-silver-mist truncate'
        title={props.items.join(', ')}
      >
        {props.items.slice(0, props.limit).join(', ')}
      </span>
      {rest.length > 0 && (
        <span className='shrink-0' title={rest.join(', ')}>
          +{rest.length}
        </span>
      )}
    </div>
  )
}

/** One model of the square: a wide row, closed by a hairline. */
export const ModelCard = memo(function ModelCard(props: ModelCardProps) {
  const { t } = useTranslation()
  const tags = parseTags(props.model.tags)
  const groups = props.showGroups ? (props.model.enable_groups ?? []) : []
  const endpoints = props.model.supported_endpoint_types ?? []
  const modelIconKey = props.model.icon || props.model.vendor_icon
  const priceOptions = {
    priceRate: props.priceRate,
    usdExchangeRate: props.usdExchangeRate,
    tokenUnit: props.tokenUnit,
    showRechargePrice: props.showRechargePrice,
    selectedGroup: props.selectedGroup,
  }

  return (
    <article className='grid min-w-0 gap-x-12 gap-y-6 border-b py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]'>
      <div className='flex min-w-0 flex-col gap-3'>
        <div className='flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1'>
          {modelIconKey && (
            <span aria-hidden='true' className='shrink-0'>
              {getLobeIcon(modelIconKey, 24)}
            </span>
          )}
          <h3
            className='type-heading-2xs min-w-0 [overflow-wrap:anywhere]'
            title={props.model.model_name}
          >
            {props.model.model_name}
          </h3>
          <CopyButton
            value={props.model.model_name}
            tooltip={t('Copy model name')}
          />
          {props.model.vendor_name && (
            <span className='text-muted-foreground text-sm'>
              {props.model.vendor_name}
            </span>
          )}
        </div>
        {props.plans && props.plans.length > 0 && (
          <ModelPlanInfo
            model={props.model}
            plans={props.plans}
            ownSubscription={props.ownSubscription}
          />
        )}
        <p className='text-silver-mist line-clamp-2 max-w-160 text-sm break-words'>
          {props.model.description || t('No description available.')}
        </p>
        {(tags.length > 0 || endpoints.length > 0 || groups.length > 0) && (
          <div className='text-muted-foreground flex min-w-0 flex-wrap gap-x-6 gap-y-1 text-xs'>
            {tags.length > 0 && (
              <MetaList label={t('Tags')} items={tags} limit={2} />
            )}
            {endpoints.length > 0 && (
              <MetaList label={t('Endpoints')} items={endpoints} limit={2} />
            )}
            {groups.length > 0 && (
              <MetaList label={t('Groups')} items={groups} limit={1} />
            )}
          </div>
        )}
      </div>
      <div className='flex min-w-0 flex-col gap-4'>
        <div
          role='group'
          aria-label={t('Pricing')}
          className='flex min-w-0 flex-col gap-2'
        >
          <ModelBillingModeBadge model={props.model} appearance='caption' />
          <ModelPriceSummary model={props.model} {...priceOptions} />
          <ModelVipPrice model={props.model} {...priceOptions} />
        </div>
        <ModelPerfBadge perf={props.perf} className='mt-auto'>
          <Button
            variant='ghost'
            size='sm'
            onClick={() => props.onClick(props.model.model_name || '')}
          >
            {t('Details')}
            <ChevronRight aria-hidden className='size-3.5' />
          </Button>
        </ModelPerfBadge>
      </div>
    </article>
  )
})
