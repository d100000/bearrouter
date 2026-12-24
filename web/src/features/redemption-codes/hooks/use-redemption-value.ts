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

import { localizedField, PLAN_PERIOD_LABEL_KEYS } from '@/features/plans'
import { useAdminPlans } from '@/features/subscriptions/hooks/use-admin-plans'
import { formatQuota } from '@/lib/format'

import type { Redemption } from '../types'

/** What a code gives, in words: an amount, or a plan with its period. */
export function useRedemptionValue(): (
  redemption: Pick<Redemption, 'quota' | 'plan_id' | 'period'>
) => string {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const plans = useAdminPlans()

  return (redemption) => {
    if (!redemption.plan_id) return formatQuota(redemption.quota)
    const record = plans.data?.find(
      ({ plan }) => plan.id === redemption.plan_id
    )
    const title = record
      ? localizedField(record.plan, 'title', language)
      : t('Plan #{{id}}', { id: redemption.plan_id })
    return redemption.period
      ? `${title} · ${t(PLAN_PERIOD_LABEL_KEYS[redemption.period])}`
      : title
  }
}
