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
import type { MySubscription, Quote, SubscriptionOverview } from '../types'

export function makeSubscription(
  overrides: Partial<MySubscription> = {}
): MySubscription {
  return {
    id: 1,
    plan: { id: 2, title: 'Pro', level_rank: 2 } as MySubscription['plan'],
    period: 'month',
    start_time: 1_700_000_000,
    end_time: 1_702_592_000,
    days_left: 20,
    paid_total: 60,
    max_concurrency: 10,
    rpm: 60,
    all_models: false,
    models: ['gpt-5'],
    windows: [
      { key: '5h', limit: 100, used: 10, ratio: 0.1, reset_at: 0 },
      { key: 'week', limit: 1000, used: 100, ratio: 0.1, reset_at: 0 },
    ] as MySubscription['windows'],
    renew_count: 0,
    upgrade_count: 0,
    can_renew: true,
    can_upgrade: true,
    convert_periods: ['quarter', 'year'],
    ...overrides,
  }
}

export function makeOverview(
  overrides: Partial<SubscriptionOverview> = {}
): SubscriptionOverview {
  return {
    subscription: null,
    balance: 0,
    balance_usage: { enabled: true, daily_limit: 0, used_today: 0 },
    vip: {
      available: false,
      active: false,
      start_time: 0,
      end_time: 0,
      period: '',
    },
    onboarding: { has_key: true, has_subscription: false, has_request: false },
    ...overrides,
  }
}

export function makeQuote(overrides: Partial<Quote> = {}): Quote {
  return {
    action: 'new',
    plan_id: 2,
    period: 'month',
    from_plan_id: 0,
    amount: 60,
    amount_quota: 30_000_000,
    balance: 0,
    balance_enough: false,
    new_price: 60,
    old_price: 0,
    remaining_periods: 0,
    paid_unexpired: 0,
    current_end: 0,
    new_end: 0,
    methods: [
      { type: 'balance', name: 'Balance' },
      { type: 'alipay', name: 'Alipay' },
    ],
    ...overrides,
  }
}
