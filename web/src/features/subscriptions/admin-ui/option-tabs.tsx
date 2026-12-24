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

export type TabOption<Value extends string> = { value: Value; label: string }

/** A text switch between a few options, for a range or a view. */
export function OptionTabs<Value extends string>(props: {
  options: readonly TabOption<Value>[]
  value: Value
  onChange: (value: Value) => void
  'aria-label': string
}) {
  return (
    <Tabs
      value={props.value}
      onValueChange={(value) => props.onChange(value as Value)}
      className='max-w-full'
    >
      <TabsList
        variant='line'
        aria-label={props['aria-label']}
        className='max-w-full justify-start overflow-x-auto'
      >
        {props.options.map((option) => (
          <TabsTrigger key={option.value} value={option.value}>
            {option.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
