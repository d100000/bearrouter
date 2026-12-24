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
import type { Key, ReactNode } from 'react'

import {
  StaticDataTable,
  type StaticDataTableColumn,
} from '@/components/data-table'
import { useIsMobile } from '@/hooks/use-mobile'

export type ResponsiveColumn<TData> = {
  id: string
  header: string
  cell: (row: TData) => ReactNode
  /** Right-aligned with even digits. */
  numeric?: boolean
}

/** A table that turns into label and value rows on a phone. */
export function ResponsiveTable<TData>(props: {
  columns: ResponsiveColumn<TData>[]
  data: TData[]
  getRowKey: (row: TData) => Key
}) {
  const isMobile = useIsMobile()

  if (isMobile) {
    return (
      <ul className='divide-line divide-y'>
        {props.data.map((row) => (
          <li key={props.getRowKey(row)} className='py-4'>
            <dl className='flex flex-col gap-1.5 text-sm'>
              {props.columns.map((column) => (
                <div key={column.id} className='flex justify-between gap-6'>
                  <dt className='text-muted-foreground shrink-0'>
                    {column.header}
                  </dt>
                  <dd className='min-w-0 text-end break-words tabular-nums'>
                    {column.cell(row)}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    )
  }

  const columns: StaticDataTableColumn<TData>[] = props.columns.map(
    (column) => ({
      id: column.id,
      header: column.header,
      className: column.numeric ? 'text-end' : undefined,
      cellClassName: column.numeric ? 'text-end tabular-nums' : undefined,
      cell: column.cell,
    })
  )

  return (
    <StaticDataTable
      columns={columns}
      data={props.data}
      getRowKey={props.getRowKey}
    />
  )
}
