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
import { Check, ChevronsUpDown } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { getSubscriptionBadgeKind, SubscriptionBadge } from '@/features/plans'
import { usePricingData } from '@/features/pricing/hooks/use-pricing-data'
import { cn } from '@/lib/utils'

import type { ModelOption } from '../../types'

type ModelPickerProps = {
  models: ModelOption[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}

/** Picks a model and shows for each one what pays for it. */
export function ModelPicker(props: ModelPickerProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const pricing = usePricingData()
  const subscriptions = new Map(
    pricing.models.map((model) => [model.model_name, model.subscription])
  )

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type='button'
            variant='ghost'
            size='sm'
            disabled={props.disabled}
            aria-label={t('Select Model')}
            className='max-w-full min-w-0'
          />
        }
      >
        <span className='truncate'>{props.value || t('Select Model')}</span>
        <ChevronsUpDown aria-hidden='true' className='opacity-50' />
      </PopoverTrigger>
      <PopoverContent
        align='end'
        collisionPadding={8}
        className='w-[min(26rem,calc(100vw-1.5rem))] p-0'
      >
        <Command>
          <CommandInput placeholder={t('Search models...')} />
          <CommandList className='max-h-80'>
            <CommandEmpty>{t('No model found.')}</CommandEmpty>
            <CommandGroup>
              {props.models.map((model) => (
                <CommandItem
                  key={model.value}
                  value={model.value}
                  onSelect={() => {
                    props.onChange(model.value)
                    setOpen(false)
                  }}
                >
                  <Check
                    aria-hidden='true'
                    className={cn(model.value !== props.value && 'opacity-0')}
                  />
                  <span className='min-w-0 flex-1 truncate'>{model.label}</span>
                  {subscriptions.has(model.value) && (
                    <SubscriptionBadge
                      kind={getSubscriptionBadgeKind(
                        model.value,
                        subscriptions.get(model.value),
                        pricing.ownSubscription
                      )}
                    />
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}
