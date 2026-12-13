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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'

import { DataTableView } from '@/components/data-table'

import { usageLogSchema } from '../../data/schema'
import { useCommonLogsColumns } from '../columns/common-logs-columns'
import { UsageLogsProvider, useUsageLogsContext } from '../usage-logs-provider'

const request = usageLogSchema.parse({
  id: 1,
  user_id: 1,
  created_at: 1,
  type: 2,
  content: '',
  ip: '192.0.2.1',
})

function RequestTable(props: { admin: boolean }) {
  const { setSensitiveVisible } = useUsageLogsContext()
  const table = useReactTable({
    columns: useCommonLogsColumns(props.admin, false),
    data: [
      request,
      { ...request, id: 2, type: 5, ip: '2001:db8::ff' },
      { ...request, id: 3, ip: '' },
      { ...request, id: 4, type: 1, ip: '203.0.113.10' },
    ],
    getCoreRowModel: getCoreRowModel(),
  })
  return (
    <>
      <button type='button' onClick={() => setSensitiveVisible(false)}>
        Hide
      </button>
      <DataTableView table={table} />
    </>
  )
}

it.each([true, false])(
  'shows request IPs by default and masks them when hidden (admin=%s)',
  async (admin) => {
    const user = userEvent.setup()
    render(
      <QueryClientProvider client={new QueryClient()}>
        <UsageLogsProvider>
          <RequestTable admin={admin} />
        </UsageLogsProvider>
      </QueryClientProvider>
    )
    const ipColumn = screen
      .getAllByRole('columnheader')
      .indexOf(screen.getByRole('columnheader', { name: 'IP' }))
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getAllByRole('cell')[ipColumn]).toHaveTextContent(
      request.ip
    )
    expect(within(rows[2]).getAllByRole('cell')[ipColumn]).toHaveTextContent(
      '2001:db8::ff'
    )
    expect(within(rows[3]).getAllByRole('cell')[ipColumn]).toHaveTextContent(
      '—'
    )
    expect(screen.queryByText('203.0.113.10')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Hide' }))
    expect(within(rows[1]).getAllByRole('cell')[ipColumn]).toHaveTextContent(
      '••••'
    )
    expect(screen.queryByText('2001:db8::ff')).not.toBeInTheDocument()
  }
)
