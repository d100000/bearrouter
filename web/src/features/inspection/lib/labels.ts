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

import type {
  InspectionFinding,
  InspectionReport,
  InspectionScope,
} from '../types'

type BadgeLabel = { label: string; variant: StatusVariant }

export function getScopeLabels(
  t: TFunction
): Record<InspectionScope, { label: string; description: string }> {
  return {
    errors: {
      label: t('Request errors'),
      description: t(
        'Sudden rises of the error rate, models or channels that keep failing'
      ),
    },
    subscriptions: {
      label: t('Subscriptions'),
      description: t('Unusual usage, failed payments, many expiries at once'),
    },
    accounts: {
      label: t('Sign-in and accounts'),
      description: t(
        'Password guessing, sign-ins from new places, mass registrations'
      ),
    },
    abuse: {
      label: t('Attacks and abuse'),
      description: t('Shared keys, artificial traffic, probing requests'),
    },
    channels: {
      label: t('Channels and cost'),
      description: t('Disabled channels, low balances, unusual costs'),
    },
  }
}

export function getSeverityLabels(
  t: TFunction
): Record<InspectionFinding['level'], BadgeLabel> {
  return {
    critical: { label: t('Critical'), variant: 'danger' },
    warning: { label: t('Warning'), variant: 'warning' },
    info: { label: t('Info'), variant: 'neutral' },
  }
}

/** The state of a run, or its overall result once it has succeeded. */
export function getReportBadge(
  t: TFunction,
  report: Pick<InspectionReport, 'status' | 'level'>
): BadgeLabel {
  if (report.status === 'running') {
    return { label: t('Running'), variant: 'blue' }
  }
  if (report.status === 'failed') {
    return { label: t('Failed'), variant: 'danger' }
  }
  if (report.level === 'ok') {
    return { label: t('No problems'), variant: 'success' }
  }
  return getSeverityLabels(t)[report.level]
}

/** Only paths of this site: a report is written by a model from site data. */
export function getInternalLink(link: string): string | null {
  return /^\/(?![/\\])/.test(link) ? link : null
}
