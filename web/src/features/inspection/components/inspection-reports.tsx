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
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { StaticPagination } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { StatusBadge } from '@/components/status-badge'
import { QueryContent, useAdminFormat } from '@/features/subscriptions/admin-ui'
import { cn } from '@/lib/utils'

import { getInspectionReports, INSPECTION_REPORTS_QUERY_KEY } from '../api'
import { getReportBadge } from '../lib/labels'
import type { InspectionReport, InspectionReportPage } from '../types'
import { InspectionReportView } from './inspection-report-view'

const PAGE_SIZE = 15
const POLL_MS = 3000
/** How long to wait for a started run to appear in the list. */
const START_WINDOW_MS = 15_000

export function InspectionReports(props: { startedAt: number }) {
  const { t } = useTranslation()
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: [...INSPECTION_REPORTS_QUERY_KEY, 'list', page],
    queryFn: () => getInspectionReports(page, PAGE_SIZE),
    placeholderData: (previous) => previous,
    refetchInterval: (current) => {
      const running = current.state.data?.items?.some(
        (report) => report.status === 'running'
      )
      const justStarted = Date.now() - props.startedAt < START_WINDOW_MS
      return running || justStarted ? POLL_MS : false
    },
  })

  return (
    <QueryContent query={query}>
      {(data) =>
        data.items?.length ? (
          <ReportList
            data={data}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onPage={(next) => {
              setPage(next)
              setSelectedId(null)
            }}
          />
        ) : (
          <EmptyState
            title={t('No reports yet')}
            description={t(
              'Run an inspection now, or switch on the daily run in the settings.'
            )}
          />
        )
      }
    </QueryContent>
  )
}

function ReportList(props: {
  data: InspectionReportPage
  /** Null shows the newest report of the page. */
  selectedId: number | null
  onSelect: (id: number | null) => void
  onPage: (page: number) => void
}) {
  const { t } = useTranslation()
  const reports = props.data.items ?? []
  const selected =
    reports.find((report) => report.id === props.selectedId) ?? reports[0]

  return (
    <div className='grid min-w-0 gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12'>
      <div className='min-w-0 space-y-4'>
        <ul
          aria-label={t('Reports')}
          className='divide-border max-h-72 divide-y overflow-y-auto lg:max-h-none'
        >
          {reports.map((report) => (
            <li key={report.id}>
              <ReportListItem
                report={report}
                selected={report.id === selected?.id}
                onSelect={() => props.onSelect(report.id)}
              />
            </li>
          ))}
        </ul>
        {props.data.total > PAGE_SIZE ? (
          <StaticPagination
            total={props.data.total}
            page={props.data.page}
            pageSize={PAGE_SIZE}
            onPage={props.onPage}
          />
        ) : null}
      </div>
      {selected ? (
        <InspectionReportView
          // A finished run has new content under the same id.
          key={`${selected.id}-${selected.status}`}
          report={selected}
          onDeleted={() => props.onSelect(null)}
        />
      ) : null}
    </div>
  )
}

function ReportListItem(props: {
  report: InspectionReport
  selected: boolean
  onSelect: () => void
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { report } = props
  return (
    <button
      type='button'
      aria-current={props.selected || undefined}
      onClick={props.onSelect}
      className={cn(
        'hover:text-foreground focus-visible:ring-ring flex w-full flex-col gap-1 rounded-sm px-1 py-3 text-start text-sm outline-none focus-visible:ring-2',
        props.selected ? 'text-foreground' : 'text-muted-foreground'
      )}
    >
      <span className='flex items-center justify-between gap-2'>
        <span className='tabular-nums'>
          {format.dateTime(report.started_at)}
        </span>
        <StatusBadge
          {...getReportBadge(t, report)}
          copyable={false}
          pulse={report.status === 'running'}
          className='text-xs'
        />
      </span>
      <span className='text-muted-foreground text-xs'>
        {report.trigger === 'manual'
          ? t('Started by hand')
          : t('Daily schedule')}
        {report.status === 'succeeded'
          ? ` · ${t('{{count}} findings', { count: report.finding_count })}`
          : null}
      </span>
    </button>
  )
}
