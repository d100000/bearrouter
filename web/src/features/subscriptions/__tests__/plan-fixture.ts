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
import type { AdminPlan } from '../types'

export const proPlan: AdminPlan = {
  id: 2,
  title: '专业版',
  subtitle: '适合每天使用',
  description: '第一行\n第二行',
  i18n: {
    en: { title: 'Pro', subtitle: 'For daily work', description: '' },
    ja: { title: 'プロ' },
  },
  level_rank: 2,
  recommended: true,
  enabled: true,
  sort_order: 3,
  period_prices: {
    month: { price: 20, enabled: true },
    quarter: { price: 54, enabled: true },
    year: { price: 192, enabled: false },
  },
  // Not a round amount in dollars: 2,500,001 units are 5.000002.
  window_5h_quota: 2_500_001,
  window_week_quota: 10_000_000,
  window_month_quota: 0,
  max_concurrency: 5,
  rpm: 60,
  all_models: false,
  models: ['gpt-5'],
  commission_ratio: 10,
  price_amount: 20,
  currency: 'USD',
  duration_unit: 'month',
  duration_value: 1,
  quota_reset_period: 'never',
  total_amount: 0,
  allow_balance_pay: false,
  allow_wallet_overflow: true,
  max_purchase_per_user: 4,
  upgrade_group: 'vip',
  downgrade_group: '',
  stripe_price_id: 'price_1',
  creem_product_id: '',
  waffo_pancake_product_id: '',
}
