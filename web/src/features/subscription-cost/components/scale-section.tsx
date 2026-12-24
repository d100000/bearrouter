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
  ShareBars,
  useAdminFormat,
} from '@/features/subscriptions/admin-ui'

import type { CostReport } from '../types'

export function ScaleSection(props: { report: CostReport }) {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const { scale, margin } = props.report
  return (
    <div className='space-y-14'>
      <FigureRow
        aria-label={t('Key figures')}
        items={[
          {
            label: t('Active subscriptions'),
            value: format.number(scale.active_subscriptions),
          },
          {
            label: t('Monthly recurring revenue'),
            value: format.usd(scale.mrr),
          },
          {
            label: t('Subscription margin'),
            value: format.usd(margin.margin),
            negative: margin.margin < 0,
          },
          {
            label: t('Margin rate'),
            value: format.share(margin.margin_rate),
            negative: margin.margin_rate < 0,
          },
        ]}
      />
      <AdminSection title={t('Subscriptions by plan')}>
        <ShareBars
          aria-label={t('Subscriptions by plan')}
          items={(scale.plans ?? []).map((plan) => ({
            id: plan.plan_id,
            name: plan.title,
            value: format.number(plan.active),
            share: plan.share,
            shareLabel: format.share(plan.share),
          }))}
        />
      </AdminSection>
    </div>
  )
}
