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

import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'

/** The text tabs of the site in a pill, for the choices around a price. */
export function PlanSegments(props: {
  label: string
  value: string
  options: { value: string; label: string; note?: string }[]
  onChange: (value: string) => void
  className?: string
}) {
  return (
    <Tabs
      value={props.value}
      onValueChange={(value) => props.onChange(String(value))}
      className={cn('max-w-full', props.className)}
    >
      <TabsList
        aria-label={props.label}
        className='border-line-strong no-scrollbar h-auto! w-full justify-start gap-0 overflow-x-auto rounded-full border p-1'
      >
        {props.options.map((option) => (
          <TabsTrigger
            key={option.value}
            value={option.value}
            className='data-active:bg-foreground data-active:text-background h-auto min-h-10 flex-auto flex-wrap gap-y-0 rounded-full px-2 py-1 font-semibold after:hidden sm:px-4'
          >
            {option.label}
            {option.note && (
              <span className='text-warning in-data-active:text-background text-xs tabular-nums'>
                {option.note}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
