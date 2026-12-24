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
import type { SubscriptionWindowKey } from '@/features/plans'

import type {
  SubscriberOrder,
  SubscriberStatus,
  SubscriberTag,
  SubscriptionOrderType,
} from '../types'

type BadgeLabel = { label: string; variant: StatusVariant }

export function getSubscriberTagLabels(
  t: TFunction
): Record<SubscriberTag, BadgeLabel> {
  return {
    loss: { label: t('Loss-making'), variant: 'danger' },
    // `blue` is the first chart color, the accent of the site.
    upgrade: { label: t('Upgrade candidate'), variant: 'blue' },
    inactive: { label: t('Low activity'), variant: 'neutral' },
    expiring: { label: t('Expiring soon'), variant: 'warning' },
    shared: { label: t('Possibly shared'), variant: 'danger' },
    healthy: { label: t('Healthy'), variant: 'success' },
  }
}

export function getSubscriberStatusLabels(
  t: TFunction
): Record<SubscriberStatus, BadgeLabel> {
  return {
    active: { label: t('Active'), variant: 'success' },
    expiring: { label: t('Expires within 7 days'), variant: 'warning' },
    expired: { label: t('Expired'), variant: 'neutral' },
  }
}

export function getWindowLabels(
  t: TFunction
): Record<SubscriptionWindowKey, string> {
  return {
    '5h': t('5-hour quota'),
    week: t('Weekly quota'),
    month: t('Monthly quota'),
  }
}

export function getOrderTypeLabels(
  t: TFunction
): Record<SubscriptionOrderType, string> {
  return {
    new: t('New purchase'),
    renew: t('Renewal'),
    upgrade: t('Upgrade'),
    convert: t('Period change'),
    vip: t('VIP purchase'),
    grant: t('Granted by admin'),
    redeem: t('Redemption code'),
  }
}

export function getOrderStatusLabels(
  t: TFunction
): Record<SubscriberOrder['status'], BadgeLabel> {
  return {
    pending: { label: t('Pending'), variant: 'warning' },
    success: { label: t('Paid'), variant: 'success' },
    expired: { label: t('Expired'), variant: 'neutral' },
    failed: { label: t('Failed'), variant: 'danger' },
    credited: { label: t('Credited to balance'), variant: 'success' },
  }
}
