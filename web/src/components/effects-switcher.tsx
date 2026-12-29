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
import { Sparkles } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useStatus } from '@/hooks/use-status'
import { cn } from '@/lib/utils'
import { useEffectsStore } from '@/stores/effects-store'

type EffectsSwitcherProps = {
  className?: string
  /** For pages whose only effects are those of a holiday. */
  holidayOnly?: boolean
}

/**
 * Lets a visitor do without what moves for show, in this browser: the blocks
 * of the home page and what falls and gathers on holidays. A holiday keeps
 * its greeting and its colours; the profile settings switch it off entirely.
 */
export function EffectsSwitcher(props: EffectsSwitcherProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const still = useEffectsStore((state) => state.still)
  const setStill = useEffectsStore((state) => state.setStill)
  const hasHoliday = Boolean(status?.holiday)

  if (props.holidayOnly && !hasHoliday) return null

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant='ghost'
            size='icon'
            className={cn(
              'text-muted-foreground aria-expanded:text-foreground hover:bg-transparent aria-expanded:bg-transparent',
              props.className
            )}
          />
        }
      >
        <span className='sr-only'>{t('Motion effects')}</span>
        <Sparkles aria-hidden='true' className='size-4' />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='w-72'>
        <DropdownMenuCheckboxItem
          checked={!still}
          onCheckedChange={(checked) => setStill(!checked)}
          className='items-start'
        >
          <span className='flex flex-col gap-0.5'>
            <span>{t('Motion effects')}</span>
            <span className='text-muted-foreground text-xs'>
              {t('Moving blocks on the home page, and what falls on holidays')}
            </span>
          </span>
        </DropdownMenuCheckboxItem>
        <p className='text-muted-foreground px-3 py-2 text-xs'>
          {t('This choice stays in this browser.')}
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
