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
import type { TFunction } from 'i18next'

import type { StatusVariant } from '@/components/status-badge'

import type { Conclusion, ConclusionLevel } from '../types'

/** One plain sentence for a finding. */
export function getConclusionText(t: TFunction, item: Conclusion): string {
  const params = item.params ?? {}
  switch (item.code) {
    case 'plan_negative_margin':
      return t(
        'The margin rate of "{{plan}}" is {{rate}}. Check its price and quota.',
        params
      )
    case 'expiry_concentration':
      return t(
        '{{count}} subscriptions, {{share}} of all, end within 30 days. Remind these users to renew.',
        params
      )
    case 'low_renewal_rate':
      return t('Only {{rate}} of ended subscriptions were renewed.', params)
    case 'channel_concentration':
      return t(
        'The channel "{{channel}}" carries {{share}} of the cost. Add another channel to spread the risk.',
        params
      )
    case 'loss_users':
      return t('{{count}} users cost more than they paid.', params)
    case 'frequent_window_hits':
      return t(
        '{{count}} users often use up a quota window. Suggest an upgrade to them.',
        params
      )
    case 'revenue_growth':
      return t('Revenue grew by {{rate}} against the period before.', params)
    case 'revenue_drop':
      return t('Revenue fell by {{rate}} against the period before.', params)
    case 'healthy_margin':
      return t('The margin rate is {{rate}}, which is healthy.', params)
    case 'no_data':
      return t('There is not enough data for a conclusion yet.')
    default:
      // A newer server may know more rules than this page.
      return t('Unknown finding: {{code}}', { code: item.code })
  }
}

export function getConclusionLevels(
  t: TFunction
): Record<ConclusionLevel, { label: string; variant: StatusVariant }> {
  return {
    critical: { label: t('Critical'), variant: 'danger' },
    warning: { label: t('Warning'), variant: 'warning' },
    info: { label: t('Info'), variant: 'neutral' },
    good: { label: t('Good'), variant: 'success' },
  }
}
