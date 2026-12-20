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
import { toIntlLocale } from '@/i18n/languages'

import type { AffiliateCommission, AffiliateLevel } from '../types'

// ============================================================================
// Affiliate Functions
// ============================================================================

/**
 * Generate affiliate registration link
 */
export function generateAffiliateLink(affCode: string): string {
  if (typeof window === 'undefined') return ''
  return `${window.location.origin}/sign-up?aff=${affCode}`
}

/**
 * Formats a commission percentage without trailing zeros, the way the given
 * interface language writes it: 12.5 → "12.5%".
 */
export function formatAffiliateRatio(ratio: number, language?: string): string {
  return new Intl.NumberFormat(toIntlLocale(language), {
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(ratio / 100)
}

export interface AffiliateLevelProgress {
  level: AffiliateLevel
  /** Set when the upgrade checks what the invitees consumed. */
  consumed?: { current: number; required: number }
  /** Set when the upgrade checks the number of invitees. */
  invites?: { current: number; required: number }
}

/**
 * The level above the one the inviter holds, with the thresholds an automatic
 * upgrade checks. Undefined when the inviter holds the highest level.
 */
export function nextAffiliateLevel(
  commission: Pick<
    AffiliateCommission,
    'levels' | 'level_id' | 'basis' | 'invitee_consumed'
  >,
  invites: number
): AffiliateLevelProgress | undefined {
  const held = commission.levels.findIndex(
    (level) => level.id === commission.level_id
  )
  const level = commission.levels[held + 1]
  if (!level) return undefined
  const progress: AffiliateLevelProgress = { level }
  if (commission.basis !== 'invites') {
    progress.consumed = {
      current: commission.invitee_consumed,
      required: level.min_consumed,
    }
  }
  if (commission.basis !== 'consumption') {
    progress.invites = { current: invites, required: level.min_invites }
  }
  return progress
}
