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
import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Clock3, Settings2, TrendingUp } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { StatusBadge } from '@/components/status-badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { toIntlLocale } from '@/i18n/languages'
import { formatBytes, formatNumber } from '@/lib/format'
import { ROLE } from '@/lib/roles'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { getTraffic, type TrafficSnapshot } from './api'
import { TrafficSettingsDialog } from './components/settings-dialog'
import { utcOffset } from './lib/config'

function TrafficSummary(props: { data: TrafficSnapshot; stale: boolean }) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const data = props.data
  const config = data.config
  const sampled = data.observed_since > 0 && data.last_sample_at > 0
  const limit = Math.round(config.limit_gb * 1e9)
  const percent = sampled && limit > 0 ? (data.used_bytes * 100) / limit : null
  const formatGB = (gb: number) =>
    `${formatNumber(gb, locale, { maximumFractionDigits: 3 })} GB`
  const usage =
    limit > 0 && data.used_bytes >= 1_000_000
      ? formatGB(data.used_bytes / 1e9)
      : formatBytes(data.used_bytes, locale)
  const projected = sampled && !props.stale ? data.projected_bytes : null
  const atRisk =
    projected != null &&
    limit > 0 &&
    projected > limit &&
    data.used_bytes < limit
  const date = new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const localTime = (timestamp: number) =>
    date.format((timestamp + config.utc_offset_minutes * 60) * 1000)
  const status = {
    normal: { label: t('Within limit'), variant: 'success' },
    warning: { label: t('Warning threshold reached'), variant: 'warning' },
    exceeded: { label: t('Traffic limit reached'), variant: 'danger' },
    unlimited: { label: t('No traffic limit'), variant: 'neutral' },
  } as const
  let direction = t('Upload and download')
  if (!config.upload) direction = t('Download only')
  if (!config.download) direction = t('Upload only')

  const metrics = [
    { label: t('Outbound traffic'), bytes: data.uploaded_bytes, icon: ArrowUp },
    {
      label: t('Inbound traffic'),
      bytes: data.downloaded_bytes,
      icon: ArrowDown,
    },
    { label: t('Last 24 hours'), bytes: data.last_24h_bytes, icon: Clock3 },
    {
      label: t('Projected cycle usage'),
      bytes: projected,
      icon: TrendingUp,
      description:
        projected == null
          ? t('Not enough samples')
          : t('Based on the last 24 hours'),
    },
  ]
  const warnings = []
  if (sampled && data.partial) {
    warnings.push(t('Some samples are missing. Actual usage may be higher.'))
    if (data.observed_since > data.cycle_start) {
      warnings.push(`${t('Start time')} · ${localTime(data.observed_since)}`)
    }
  }
  if (atRisk) warnings.push(t('Projected usage exceeds the monthly limit.'))

  return (
    <div className='space-y-4 px-4 py-4 sm:px-5'>
      <div className='grid min-w-0 items-center gap-5 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]'>
        <div className='min-w-0 space-y-2'>
          <div className='flex flex-wrap items-center gap-2'>
            <h3 className='text-sm font-medium'>{t('Cycle usage')}</h3>
            <div className='max-w-full min-w-0' role='status'>
              {!sampled && (
                <StatusBadge copyable={false}>
                  {t('Waiting for samples')}
                </StatusBadge>
              )}
              {sampled && props.stale && (
                <StatusBadge variant='warning' copyable={false}>
                  {t('Updates paused')}
                </StatusBadge>
              )}
              {sampled && !props.stale && (
                <StatusBadge {...status[data.status]} copyable={false} />
              )}
            </div>
          </div>
          <div className='flex flex-wrap items-baseline gap-x-2 tabular-nums'>
            <span className='text-2xl font-semibold'>
              {sampled ? usage : '—'}
            </span>
            {limit > 0 && (
              <span className='text-muted-foreground text-sm'>
                / {formatGB(config.limit_gb)}
              </span>
            )}
          </div>
          {percent != null && (
            <>
              <Progress
                aria-label={t('Cycle usage')}
                value={Math.min(100, percent)}
                className={cn(
                  '**:data-[slot=progress-track]:h-1.5',
                  data.status === 'warning' &&
                    '**:data-[slot=progress-indicator]:bg-warning',
                  data.status === 'exceeded' &&
                    '**:data-[slot=progress-indicator]:bg-destructive'
                )}
              />
              <div className='flex flex-wrap justify-between gap-x-2 text-xs tabular-nums'>
                <span>
                  {formatNumber(Math.floor(percent * 10) / 10, locale)}%
                </span>
                <span>
                  {t('Remaining')} ·{' '}
                  {formatBytes(Math.max(0, limit - data.used_bytes), locale)}
                </span>
              </div>
            </>
          )}
          <div className='text-muted-foreground flex flex-wrap justify-between gap-x-2 text-xs'>
            <span>{direction}</span>
            {limit > 0 && (
              <span>
                {t('Notifications')} ·{' '}
                {config.notify
                  ? `${formatNumber(config.warning_percent, locale)}% / 100%`
                  : t('Disabled')}
              </span>
            )}
          </div>
        </div>
        <dl className='grid grid-cols-2 gap-4 @3xl:border-s @3xl:ps-5 @5xl:grid-cols-4'>
          {metrics.map((metric) => (
            <div key={metric.label} className='min-w-0 space-y-1'>
              <dt className='text-muted-foreground flex items-center gap-1.5 text-xs'>
                <metric.icon className='size-3.5 shrink-0' aria-hidden='true' />
                {metric.label}
              </dt>
              <dd className='font-semibold tabular-nums'>
                {sampled && metric.bytes != null
                  ? formatBytes(metric.bytes, locale)
                  : '—'}
              </dd>
              {metric.description && !props.stale && (
                <dd className='text-muted-foreground text-xs'>
                  {metric.description}
                </dd>
              )}
            </div>
          ))}
        </dl>
      </div>
      {warnings.length > 0 && (
        <Alert className='border-warning/30 bg-warning/5'>
          <AlertDescription>{warnings.join(' ')}</AlertDescription>
        </Alert>
      )}
      <div className='text-muted-foreground flex flex-wrap justify-between gap-x-4 gap-y-1 border-t pt-3 text-xs'>
        <span>
          {t('Next reset')} · {localTime(data.cycle_end)} (
          {utcOffset(config.utc_offset_minutes)})
        </span>
        {sampled && (
          <span>
            {t('Updated at {{time}}', { time: localTime(data.last_sample_at) })}
          </span>
        )}
        {!!data.interfaces?.length && (
          <span className='break-all'>
            {t('Network interfaces')} · {data.interfaces.join(', ')}
          </span>
        )}
      </div>
    </div>
  )
}

const selectionKey = ['server-traffic-selection'] as const

function TrafficMonitor() {
  const { t } = useTranslation()
  const titleId = useId()
  // Reuse the selection across pages until the signed-in query cache is cleared.
  const client = useQueryClient()
  const { data: selection } = useQuery<Pick<TrafficSnapshot, 'node' | 'nodes'>>(
    {
      queryKey: selectionKey,
      queryFn: skipToken,
      gcTime: Infinity,
    }
  )
  const [editing, setEditing] =
    useState<Pick<TrafficSnapshot, 'node' | 'config'>>()
  const query = useQuery({
    queryKey: ['server-traffic', selection?.node],
    // Keep the first responding node selected even behind a load balancer.
    queryFn: ({ queryKey, signal }) =>
      getTraffic(
        selection?.node ?? client.getQueryData<TrafficSnapshot>(queryKey)?.node,
        signal
      ),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    staleTime: 55_000,
    retry: false,
    meta: { errorToast: false, errorRedirect: false },
  })
  const data = query.data
  const nodes = data?.nodes ?? selection?.nodes ?? []
  const node = data?.node ?? selection?.node
  const cacheAge = Math.max(
    0,
    Math.floor((Date.now() - query.dataUpdatedAt) / 1000)
  )

  return (
    <section
      aria-labelledby={titleId}
      className='bg-card @container min-w-0 rounded-2xl border shadow-xs'
    >
      <div className='flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3 sm:px-5'>
        <div className='min-w-0'>
          <h2 id={titleId} className='text-sm font-semibold'>
            {t('Server traffic')}
          </h2>
          <p className='text-muted-foreground mt-1 text-xs'>
            {t('Recorded every minute, even when the dashboard is closed.')}
          </p>
        </div>
        <div className='flex max-w-full flex-wrap items-center gap-2'>
          {nodes.length > 1 ? (
            <NativeSelect
              className='max-w-full sm:max-w-64'
              size='sm'
              aria-label={t('Node')}
              value={node}
              onChange={(event) =>
                client.setQueryData(selectionKey, {
                  node: event.target.value,
                  nodes,
                })
              }
            >
              {nodes.map((name) => (
                <NativeSelectOption key={name} value={name}>
                  {name}
                </NativeSelectOption>
              ))}
            </NativeSelect>
          ) : (
            <span className='text-muted-foreground text-xs break-all'>
              {node}
            </span>
          )}
          <Button
            size='sm'
            variant='outline'
            disabled={!data}
            onClick={() => setEditing(data)}
          >
            <Settings2 aria-hidden='true' />
            {t('Traffic settings')}
          </Button>
        </div>
      </div>
      {query.isPending && <Skeleton className='m-4 h-32' />}
      {query.isError && !data && (
        <ErrorState
          className='min-h-40'
          description={t('Unable to load server traffic')}
          onRetry={() => void query.refetch()}
        />
      )}
      {data && (
        <TrafficSummary
          data={data}
          stale={
            query.isError ||
            data.server_time + cacheAge - data.last_sample_at > 120
          }
        />
      )}
      {editing && (
        <TrafficSettingsDialog
          node={editing.node}
          config={editing.config}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  )
}

export function ServerTraffic() {
  const isRoot = useAuthStore(
    (state) => state.auth.user?.role === ROLE.SUPER_ADMIN
  )
  return isRoot ? <TrafficMonitor /> : null
}
