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
import { expect, test } from 'vitest'

import type { PricingModel } from '@/features/pricing/types'

import {
  getVendorBadgeKind,
  listVendors,
  pickPopularModels,
} from '../popular-models'

function model(name: string, vendor?: string): PricingModel {
  return { model_name: name, vendor_name: vendor } as PricingModel
}

const ordered = [
  model('a-1', 'A'),
  model('a-2', 'A'),
  model('a-3', 'A'),
  model('b-1', 'B'),
  model('c-1', 'C'),
]

test('a vendor with many models leaves room for the first model of the others', () => {
  expect(pickPopularModels(ordered, 4).map((item) => item.model_name)).toEqual([
    'a-1',
    'b-1',
    'c-1',
    'a-2',
  ])
})

test('a short list is returned whole, in its order', () => {
  expect(pickPopularModels(ordered.slice(0, 2), 6)).toEqual(ordered.slice(0, 2))
  expect(pickPopularModels([], 6)).toEqual([])
})

test('vendors are listed once, in order, and models without one are left out', () => {
  expect(
    listVendors([model('loose'), ...ordered]).map((vendor) => vendor.name)
  ).toEqual(['A', 'B', 'C'])
  expect(listVendors([])).toEqual([])
})

test('a vendor without an icon of its own takes the one of its first model', () => {
  const [vendor] = listVendors([{ ...model('a-1', 'A'), icon: 'OpenAI' }])
  expect(vendor).toMatchObject({ name: 'A', icon: 'OpenAI' })
})

test('a vendor is marked by the best way to pay for one of its models', () => {
  const [vendor] = listVendors([
    model('a-1', 'A'),
    { ...model('a-2', 'A'), subscription: { eligible: true, plan_ids: [1] } },
  ])

  expect(getVendorBadgeKind(vendor, null)).toBe('eligible')
  expect(getVendorBadgeKind(vendor, { plan_id: 2, level_rank: 1 })).toBe(
    'upgrade'
  )
  expect(
    getVendorBadgeKind(vendor, { plan_id: 1, level_rank: 1, models: ['a-1'] })
  ).toBe('mine')
  expect(getVendorBadgeKind({ name: 'A', models: [] }, null)).toBe('balance')
})
