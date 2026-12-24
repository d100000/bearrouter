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
import { CopyButton } from '@/components/copy-button'
import { cn } from '@/lib/utils'

/** A labelled value to copy: a key, an address, an example. */
export function CopyField(props: {
  label: string
  value: string
  copyLabel: string
  className?: string
}) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', props.className)}>
      <span className='type-label'>{props.label}</span>
      <div className='flex min-w-0 items-center gap-3'>
        <code className='min-w-0 font-mono text-sm break-all select-all'>
          {props.value}
        </code>
        <CopyButton
          value={props.value}
          tooltip={props.copyLabel}
          aria-label={props.copyLabel}
        />
      </div>
    </div>
  )
}
