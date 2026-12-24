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
import { useTranslation } from 'react-i18next'

import { EmptyState } from '@/components/empty-state'
import { PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import {
  AdminSection,
  FigureRow,
  QueryContent,
  ShareBars,
  useAdminFormat,
} from '@/features/subscriptions/admin-ui'

import { getSubscriber, SUBSCRIBERS_QUERY_KEY } from '../api'
import type { SubscriberDetailData } from '../types'
import { SubscriberActions } from './subscriber-actions'
import { SubscriberStatusBadge, SubscriberTags } from './subscriber-badges'
import { SubscriberMetricsSection } from './subscriber-metrics'
import { SubscriberOrders } from './subscriber-orders'
import { SubscriberUsage } from './subscriber-usage'
import { WindowUsage } from './window-usage'

/** Everything about one subscriber; shown in a dialog and on its own page. */
export function SubscriberDetail(props: {
  userId: number
  /** Known from the list; shown before the detail has loaded. */
  username?: string
}) {
  const { t } = useTranslation()
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: [...SUBSCRIBERS_QUERY_KEY, 'detail', props.userId],
    queryFn: () => getSubscriber(props.userId),
  })
  const detail = query.data
  const username =
    detail?.username ||
    props.username ||
    t('User #{{id}}', { id: props.userId })
  const hasSubscription = Boolean(detail?.subscription_id)

  return (
    <div className='min-w-0 space-y-10'>
      <header className='space-y-4'>
        {detail ? (
          <div className='flex flex-wrap items-center gap-x-4 gap-y-1'>
            {props.username ? null : (
              <span className='text-lg break-all'>{detail.username}</span>
            )}
            <SubscriberStatusBadge status={detail.status} />
            <SubscriberTags tags={detail.tags} />
            <span className='text-muted-foreground text-sm break-all'>
              {detail.email}
            </span>
          </div>
        ) : null}
        <SubscriberActions
          user={{ id: props.userId, username }}
          hasSubscription={hasSubscription}
        />
      </header>
      <QueryContent query={query}>
        {(data) =>
          data?.subscription_id ? (
            <DetailSections detail={data} />
          ) : (
            <EmptyState
              title={t('This user has no subscription')}
              description={t(
                'Grant one here, or wait until the user buys a plan.'
              )}
            />
          )
        }
      </QueryContent>
    </div>
  )
}

function DetailSections(props: { detail: SubscriberDetailData }) {
  const { t } = useTranslation()
  const { detail } = props
  return (
    <div className='space-y-12'>
      <SubscriberOverview detail={detail} />
      <AdminSection title={t('Quota windows')}>
        <WindowUsage windows={detail.windows} detailed />
      </AdminSection>
      <SubscriberMetricsSection metrics={detail.metrics} />
      <SubscriberUsage userId={detail.user_id} username={detail.username} />
      <div className='grid gap-12 lg:grid-cols-2'>
        <ModelDistribution detail={detail} />
        <LimitsSection detail={detail} />
      </div>
      <SubscriberOrders orders={detail.orders ?? []} />
    </div>
  )
}

function SubscriberOverview(props: { detail: SubscriberDetailData }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { detail } = props
  const { balance_usage: balanceUsage } = detail
  const limit = (value: number) =>
    value > 0 ? format.number(value) : t('Unlimited')

  let balanceText = t('Off')
  if (balanceUsage.enabled) {
    balanceText =
      balanceUsage.daily_limit > 0
        ? t('On, up to {{amount}} a day', {
            amount: format.quota(balanceUsage.daily_limit),
          })
        : t('On, no daily limit')
  }

  const facts: [string, string][] = [
    [t('Plan'), detail.plan_title || '-'],
    [
      t('Billing period'),
      detail.period ? t(PLAN_PERIOD_LABEL_KEYS[detail.period]) : '-',
    ],
    [t('Start time'), format.date(detail.start_time)],
    [t('Expires at'), format.date(detail.end_time)],
    [
      t('Days left'),
      `${format.number(detail.days_left)} / ${format.number(detail.days_total)}`,
    ],
    [t('Paid in total'), format.usd(detail.paid_total)],
    [t('Renewals'), format.number(detail.renew_count)],
    [t('Upgrades'), format.number(detail.upgrade_count)],
    [
      t('VIP'),
      detail.vip
        ? t('Until {{date}}', { date: format.date(detail.vip_end_time) })
        : t('No'),
    ],
    [t('Balance usage'), balanceText],
    [t('Concurrent requests'), limit(detail.max_concurrency)],
    [t('Requests per minute'), limit(detail.rpm)],
  ]

  return (
    <div className='space-y-8'>
      <FigureRow
        aria-label={t('This cycle')}
        size='small'
        items={[
          {
            label: t('Subscription quota used'),
            value: format.quota(detail.subscription_quota),
            hint: t('This cycle'),
          },
          {
            label: t('Upstream cost'),
            value: format.quota(detail.cost_quota),
            hint: t('This cycle'),
          },
          {
            label: t('Amount paid'),
            value: format.usd(detail.paid),
            hint: t('This cycle'),
          },
          {
            label: t('Margin'),
            value: format.usd(detail.margin),
            hint: t('This cycle'),
            negative: detail.margin < 0,
          },
        ]}
      />
      <AdminSection title={t('Overview')}>
        <dl className='grid gap-x-12 sm:grid-cols-2'>
          {facts.map(([label, value]) => (
            <div
              key={label}
              className='border-border flex justify-between gap-4 border-b py-2.5 text-sm'
            >
              <dt className='text-muted-foreground'>{label}</dt>
              <dd className='text-end tabular-nums'>{value}</dd>
            </div>
          ))}
        </dl>
      </AdminSection>
    </div>
  )
}

function ModelDistribution(props: { detail: SubscriberDetailData }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  return (
    <AdminSection title={t('Models used')}>
      <ShareBars
        aria-label={t('Models used')}
        emptyText={t('No requests in this cycle')}
        items={(props.detail.models ?? []).map((model) => ({
          id: model.model,
          name: model.model,
          value: `${format.quota(model.quota)} · ${t('{{count}} requests', {
            count: model.requests,
          })}`,
          share: model.share,
          shareLabel: format.share(model.share),
        }))}
      />
      {props.detail.model_ratios?.length ? (
        <p className='text-muted-foreground text-xs leading-5'>
          {t('Own model ratios')}:{' '}
          {props.detail.model_ratios
            .map((item) => `${item.model} × ${format.number(item.ratio)}`)
            .join(', ')}
        </p>
      ) : null}
    </AdminSection>
  )
}

function LimitsSection(props: { detail: SubscriberDetailData }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { limits } = props.detail
  return (
    <AdminSection title={t('Limits and blocks')}>
      <FigureRow
        size='small'
        items={[
          {
            label: t('Rate limited (429)'),
            value: format.number(limits.rate_limited),
          },
          {
            label: t('Blocked requests'),
            value: format.number(limits.blocked),
          },
          {
            label: t('Peak concurrency'),
            value: format.number(limits.peak_concurrency),
          },
          {
            label: t('5-hour window full'),
            value: format.number(limits.hits_5h),
          },
          {
            label: t('Week window full'),
            value: format.number(limits.hits_week),
          },
          {
            label: t('Month window full'),
            value: format.number(limits.hits_month),
          },
        ]}
      />
    </AdminSection>
  )
}
