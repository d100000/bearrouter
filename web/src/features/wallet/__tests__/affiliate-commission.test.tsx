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
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { AffiliateCommissionSummary } from '../components/affiliate-commission-summary'
import { formatAffiliateRatio, nextAffiliateLevel } from '../lib/affiliate'
import type { AffiliateCommission } from '../types'

const levels = [
  { id: 1, name: 'Bronze', ratio: 5, min_consumed: 0, min_invites: 0 },
  { id: 2, name: 'Silver', ratio: 10, min_consumed: 10000, min_invites: 2 },
  { id: 5, name: 'Gold', ratio: 20.5, min_consumed: 50000, min_invites: 3 },
]

function commission(patch: Partial<AffiliateCommission>): AffiliateCommission {
  return {
    enabled: true,
    auto_upgrade: true,
    basis: 'consumption',
    default_ratio: 1,
    levels,
    level_id: 1,
    level_name: 'Bronze',
    level_locked: false,
    custom_ratio: null,
    ratio: 5,
    invitee_consumed: 4000,
    commission_total: 200,
    invite_count: 1,
    ...patch,
  }
}

test('ratios are shown without trailing zeros', () => {
  expect(formatAffiliateRatio(10)).toBe('10%')
  expect(formatAffiliateRatio(12.5)).toBe('12.5%')
  expect(formatAffiliateRatio(0.15)).toBe('0.15%')
  expect(formatAffiliateRatio(0)).toBe('0%')
})

test('the next level carries only the thresholds the upgrade checks', () => {
  expect(nextAffiliateLevel(commission({}), 1)).toEqual({
    level: levels[1],
    consumed: { current: 4000, required: 10000 },
  })
  expect(nextAffiliateLevel(commission({ basis: 'invites' }), 1)).toEqual({
    level: levels[1],
    invites: { current: 1, required: 2 },
  })
  expect(
    nextAffiliateLevel(commission({ basis: 'both', level_id: 2 }), 2)
  ).toEqual({
    level: levels[2],
    consumed: { current: 4000, required: 50000 },
    invites: { current: 2, required: 3 },
  })
  // Without a level the lowest one is next; at the top there is none.
  expect(nextAffiliateLevel(commission({ level_id: 0 }), 0)?.level).toBe(
    levels[0]
  )
  expect(nextAffiliateLevel(commission({ level_id: 5 }), 9)).toBeUndefined()
  expect(
    nextAffiliateLevel(commission({ levels: [], level_id: 0 }), 0)
  ).toBeUndefined()
})

test('the summary shows the ratio, the level and what the next level needs', () => {
  const { rerender } = render(
    <AffiliateCommissionSummary
      commission={commission({ basis: 'both' })}
      invites={1}
    />
  )
  expect(screen.getByText('Bronze')).toBeInTheDocument()
  expect(
    screen.getByText('You earn 5% of what the people you invited spend.')
  ).toBeInTheDocument()
  expect(screen.getByText(/Next level Silver \(10%\)/)).toHaveTextContent(
    '1 of 2 invites'
  )

  // A level an admin locked, or upgrades switched off, has no next level.
  rerender(
    <AffiliateCommissionSummary
      commission={commission({ level_locked: true })}
      invites={1}
    />
  )
  expect(screen.queryByText(/Next level/)).not.toBeInTheDocument()
  rerender(
    <AffiliateCommissionSummary
      commission={commission({
        auto_upgrade: false,
        level_id: 0,
        level_name: '',
        ratio: 1,
      })}
      invites={1}
    />
  )
  expect(screen.queryByText(/Next level/)).not.toBeInTheDocument()
  expect(
    screen.getByText('You earn 1% of what the people you invited spend.')
  ).toBeInTheDocument()
})
