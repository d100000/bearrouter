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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRouter } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { ConfirmDialog } from '@/components/confirm-dialog'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  AdminSection,
  QueryContent,
  useAdminFormat,
} from '@/features/subscriptions/admin-ui'
import { formatBytes } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import {
  deleteInspectionReport,
  getInspectionReport,
  INSPECTION_REPORTS_QUERY_KEY,
} from '../api'
import {
  getInternalLink,
  getReportBadge,
  getScopeLabels,
  getSeverityLabels,
} from '../lib/labels'
import {
  INSPECTION_SCOPES,
  type InspectionFinding,
  type InspectionReport,
} from '../types'

export function InspectionReportView(props: {
  report: InspectionReport
  onDeleted: () => void
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { report } = props
  const facts = [
    `${format.dateTime(report.window_start)} – ${format.dateTime(report.window_end)}`,
    report.model || t('Written by rules, without a model'),
    report.size_bytes > 0 ? formatBytes(report.size_bytes) : '',
    report.quota > 0
      ? t('Cost {{amount}}', { amount: format.quota(report.quota) })
      : '',
  ].filter(Boolean)

  return (
    <article className='min-w-0 space-y-8'>
      <header className='space-y-3'>
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <StatusBadge {...getReportBadge(t, report)} copyable={false} />
          {report.status === 'running' ? null : (
            <DeleteReportButton
              reportId={report.id}
              onDeleted={props.onDeleted}
            />
          )}
        </div>
        <p className='text-muted-foreground text-xs leading-5'>
          {facts.join(' · ')}
        </p>
      </header>
      {report.status === 'running' ? (
        <p role='status' className='text-muted-foreground'>
          {t('The inspection is running. The report appears here by itself.')}
        </p>
      ) : null}
      {report.status === 'failed' ? (
        <div role='alert' className='space-y-2'>
          <p className='text-xl font-normal'>{t('This inspection failed')}</p>
          <p className='text-destructive text-sm break-words whitespace-pre-wrap'>
            {report.error ? t(report.error) : t('No reason was recorded.')}
          </p>
        </div>
      ) : null}
      {report.status === 'succeeded' ||
      (report.status === 'failed' && report.finding_count > 0) ? (
        <ReportBody report={report} />
      ) : null}
    </article>
  )
}

function ReportBody(props: { report: InspectionReport }) {
  const { t } = useTranslation()
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: [...INSPECTION_REPORTS_QUERY_KEY, 'detail', props.report.id],
    queryFn: () => getInspectionReport(props.report.id),
  })
  const scopes = getScopeLabels(t)

  return (
    <>
      <p className='text-base leading-snug font-normal whitespace-pre-line sm:text-lg'>
        {props.report.summary}
      </p>
      <QueryContent query={query} className='space-y-12'>
        {(report) => {
          const findings = report.findings ?? []
          if (findings.length === 0) {
            return (
              <p className='text-muted-foreground'>{t('Nothing to report')}</p>
            )
          }
          return (
            <>
              {INSPECTION_SCOPES.map((scope) => {
                const items = findings.filter((item) => item.scope === scope)
                return items.length > 0 ? (
                  <AdminSection key={scope} title={scopes[scope].label}>
                    <ul className='divide-border divide-y'>
                      {items.map((finding) => (
                        <FindingItem
                          key={`${finding.level}-${finding.title}-${finding.metric}`}
                          finding={finding}
                        />
                      ))}
                    </ul>
                  </AdminSection>
                ) : null
              })}
            </>
          )
        }}
      </QueryContent>
    </>
  )
}

function FindingItem(props: { finding: InspectionFinding }) {
  const { t } = useTranslation()
  const router = useRouter()
  const { finding } = props
  const link = getInternalLink(finding.link ?? '')
  return (
    <li className='space-y-1.5 py-4'>
      <div className='flex flex-wrap items-baseline gap-x-4 gap-y-1'>
        <StatusBadge
          {...getSeverityLabels(t)[finding.level]}
          copyable={false}
          className='text-xs'
        />
        <h4 className='min-w-0 text-base font-normal break-words'>
          {finding.title}
        </h4>
        {finding.metric ? (
          <span className='text-muted-foreground tabular-nums'>
            {finding.metric}
          </span>
        ) : null}
      </div>
      {finding.detail ? (
        <p className='text-muted-foreground max-w-prose text-sm break-words'>
          {finding.detail}
        </p>
      ) : null}
      {finding.action ? (
        <p className='max-w-prose text-sm break-words'>
          <span className='text-muted-foreground'>
            {t('Suggested action')}:{' '}
          </span>
          {finding.action}
        </p>
      ) : null}
      {link ? (
        <a
          href={link}
          className='hover:text-primary text-sm underline underline-offset-4'
          onClick={(event) => {
            if (event.metaKey || event.ctrlKey || event.shiftKey) return
            event.preventDefault()
            router.history.push(link)
          }}
        >
          {t('View details')}
        </a>
      ) : null}
    </li>
  )
}

function DeleteReportButton(props: {
  reportId: number
  onDeleted: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const mutation = useMutation({
    mutationFn: () => deleteInspectionReport(props.reportId),
    onSuccess: () => {
      toast.success(t('Report deleted'))
      setOpen(false)
      props.onDeleted()
      void queryClient.invalidateQueries({
        queryKey: [...INSPECTION_REPORTS_QUERY_KEY, 'list'],
      })
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })
  return (
    <>
      <Button size='sm' variant='destructive' onClick={() => setOpen(true)}>
        {t('Delete report')}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t('Delete this report?')}
        desc={t('The report is removed for good.')}
        confirmText={t('Delete report')}
        destructive
        isLoading={mutation.isPending}
        handleConfirm={() => mutation.mutate()}
      />
    </>
  )
}
