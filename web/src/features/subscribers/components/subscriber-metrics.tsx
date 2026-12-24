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
import { useTranslation } from 'react-i18next'

import {
  AdminSection,
  FigureRow,
  useAdminFormat,
} from '@/features/subscriptions/admin-ui'

import type { SubscriberMetrics } from '../types'

/** The eight figures that tell whether a user earns, loses, leaves or upgrades. */
export function SubscriberMetricsSection(props: {
  metrics: SubscriberMetrics
}) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { metrics } = props
  const hits = metrics.window_hits

  return (
    <AdminSection title={t('Metrics')}>
      <FigureRow
        size='small'
        items={[
          {
            label: t('Quota utilization'),
            value: format.share(metrics.quota_utilization),
            hint: t(
              'Subscription quota used this cycle out of the month quota. Shows whether the plan is too big or too small.'
            ),
          },
          {
            label: t('Quota runs out on'),
            value: metrics.projected_exhaust_at
              ? format.date(metrics.projected_exhaust_at)
              : t('Lasts until the reset'),
            hint: t('Projected from the average of the last 7 days.'),
          },
          {
            label: t('Windows used up'),
            value: `${format.number(hits['5h'])} / ${format.number(hits.week)} / ${format.number(hits.month)}`,
            hint: t(
              '5-hour, week and month window. Often full means a likely upgrade.'
            ),
          },
          {
            label: t('Cost recovery'),
            value: format.share(metrics.cost_recovery),
            hint: t(
              'Upstream cost out of what the user paid. Above 100% is a loss.'
            ),
            negative: metrics.cost_recovery > 1,
          },
          {
            label: t('Balance share'),
            value: format.share(metrics.wallet_share),
            hint: t(
              'Balance usage out of all usage. A high share means the plan is not enough.'
            ),
          },
          {
            label: t('Active days'),
            value: format.share(metrics.active_day_ratio),
            hint: t(
              'Days with requests out of the days so far. A low share means the user may leave.'
            ),
          },
          {
            label: t('Peak concurrency share'),
            value: format.share(metrics.peak_concurrency_ratio),
            hint: t(
              'Highest concurrency out of the plan limit. Shows whether the limit fits.'
            ),
          },
          {
            label: t('Keys / IP addresses'),
            value: `${format.number(metrics.key_count)} / ${format.number(metrics.ip_count)}`,
            hint: t(
              'Used in the same period. Many of both suggest a shared account.'
            ),
          },
        ]}
      />
    </AdminSection>
  )
}
