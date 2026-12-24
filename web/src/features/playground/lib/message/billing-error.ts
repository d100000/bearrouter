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

import { formatQuotaAsMoney } from '@/features/plans'

import type { ApiErrorMetadata } from '../../types'

export type BillingErrorAction = {
  labelKey: string
  to: '/subscription' | '/wallet' | '/keys' | '/pricing'
  hash?: string
  search?: { action: 'upgrade' }
}

export type BillingError = {
  text: string
  /** `limit` clears up by itself or with a click; `blocked` does not. */
  tone: 'limit' | 'blocked'
  /** The way out that helps most comes first. */
  actions: BillingErrorAction[]
}

type BillingErrorContext = {
  code?: string | null
  metadata?: ApiErrorMetadata | null
  /** Model of the request, for errors that do not repeat it. */
  model: string
  hasSubscription: boolean
  t: TFunction
  locale?: string
}

const TURN_ON_BALANCE: BillingErrorAction = {
  labelKey: 'Turn on Balance usage',
  to: '/subscription',
  hash: 'balance-usage',
}
const CHANGE_BALANCE_LIMIT: BillingErrorAction = {
  labelKey: 'Change the daily limit',
  to: '/subscription',
  hash: 'balance-usage',
}
const UPGRADE: BillingErrorAction = {
  labelKey: 'Upgrade plan',
  to: '/subscription',
  search: { action: 'upgrade' },
}
const TOP_UP: BillingErrorAction = { labelKey: 'Top up', to: '/wallet' }
const CHOOSE_PLAN: BillingErrorAction = {
  labelKey: 'Choose a plan',
  to: '/subscription',
}

const REASON_KEYS: Record<string, string> = {
  quota_exhausted: 'subscription quota used up',
  model_not_in_plan: 'model not in your plan',
  balance_only: 'balance-only model',
  no_subscription: 'no subscription',
}

const WINDOW_MESSAGE_KEYS: Record<string, string> = {
  '5h': 'Your 5-hour subscription quota is used up and resets at {{time}}. Turn on “Balance usage” to continue right away, or upgrade your plan.',
  week: 'Your weekly subscription quota is used up and resets at {{time}}. Turn on “Balance usage” to continue right away, or upgrade your plan.',
  month:
    'Your monthly subscription quota is used up and resets at {{time}}. Turn on “Balance usage” to continue right away, or upgrade your plan.',
}

/**
 * Explains a refused request in the interface language. The API itself always
 * answers in English; its code and metadata carry what the sentence needs.
 * Returns null for errors that are not about plans, balance or limits.
 */
export function getBillingError(
  context: BillingErrorContext
): BillingError | null {
  const { code, t, locale } = context
  const metadata = context.metadata ?? {}
  const model = metadata.model || context.model
  const formatTime = (timestamp: number) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(timestamp * 1000)
  const formatLimit = (limit: number | undefined) =>
    limit && limit > 0
      ? new Intl.NumberFormat(locale).format(limit)
      : t('unlimited')

  switch (code) {
    case 'model_not_in_plan':
      return {
        text: t(
          'Model {{model}} is available, but it is not included in your current plan “{{plan}}”. Turn on “Balance usage” to use it on a pay-as-you-go basis, or upgrade to a plan that includes it.',
          { model, plan: metadata.plan }
        ),
        tone: 'blocked',
        actions: [TURN_ON_BALANCE, UPGRADE],
      }
    case 'balance_only_model':
      return {
        text: t(
          'Model {{model}} cannot use subscription quota and is billed from your balance only. Turn on “Balance usage” to use it.',
          { model }
        ),
        tone: 'blocked',
        actions: [TURN_ON_BALANCE],
      }
    case 'quota_window_exhausted':
      return {
        text: t(
          WINDOW_MESSAGE_KEYS[metadata.window ?? ''] ??
            WINDOW_MESSAGE_KEYS['5h'],
          { time: metadata.reset_at ? formatTime(metadata.reset_at) : '–' }
        ),
        tone: 'limit',
        actions: [TURN_ON_BALANCE, UPGRADE],
      }
    case 'insufficient_balance':
      return {
        text: t(
          'This request is billed from your balance (reason: {{reason}}), but your balance of {{amount}} is not enough. Top up and try again.',
          {
            reason: t(
              REASON_KEYS[metadata.reason ?? ''] ?? REASON_KEYS.no_subscription
            ),
            amount: formatQuotaAsMoney(metadata.balance ?? 0, { locale }),
          }
        ),
        tone: 'blocked',
        actions: context.hasSubscription ? [TOP_UP] : [TOP_UP, CHOOSE_PLAN],
      }
    case 'balance_daily_limit':
      return {
        text: t(
          'Today’s balance usage has reached your daily limit of {{amount}}. Raise the limit, or try again tomorrow.',
          { amount: formatQuotaAsMoney(metadata.limit ?? 0, { locale }) }
        ),
        tone: 'limit',
        actions: [CHANGE_BALANCE_LIMIT],
      }
    case 'rate_limited':
      return {
        text: t(
          'Too many requests. Your plan allows {{concurrency}} concurrent requests and {{rpm}} requests per minute. Retry shortly, or upgrade your plan for higher limits.',
          {
            concurrency: formatLimit(metadata.concurrency),
            rpm: formatLimit(metadata.rpm),
          }
        ),
        tone: 'limit',
        actions: [UPGRADE],
      }
    case 'key_model_restricted':
      return {
        text: t(
          'This API key is not allowed to use model {{model}}. Change the key’s model restrictions in Console → API Keys.',
          { model }
        ),
        tone: 'blocked',
        actions: [{ labelKey: 'Open API Keys', to: '/keys' }],
      }
    case 'model_not_found':
      return {
        text: t(
          'Model {{model}} does not exist. See the Models page for available models.',
          { model }
        ),
        tone: 'blocked',
        actions: [{ labelKey: 'View models', to: '/pricing' }],
      }
    default:
      return null
  }
}
