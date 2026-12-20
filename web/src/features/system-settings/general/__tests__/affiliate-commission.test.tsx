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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, expect, test, vi } from 'vitest'

import { api } from '@/lib/api'

import { SettingsPageProvider } from '../../components/settings-page-context'
import {
  AffiliateCommissionSection,
  type AffiliateCommissionDefaults,
} from '../affiliate-commission-section'

const saved: AffiliateCommissionDefaults = {
  enabled: false,
  defaultRatio: 0,
  autoUpgrade: true,
  basis: 'consumption',
  levels:
    '[{"id":3,"name":"Bronze","ratio":5,"min_consumed":0,"min_invites":0}]',
}

function Fixture(props: {
  defaults: AffiliateCommissionDefaults
  complianceConfirmed?: boolean
}) {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div ref={setContainer} />
      <SettingsPageProvider actionsContainer={container}>
        <AffiliateCommissionSection
          defaultValues={props.defaults}
          complianceConfirmed={props.complianceConfirmed}
        />
      </SettingsPageProvider>
    </>
  )
}

function renderSection(
  defaults = saved,
  complianceConfirmed: boolean | undefined = undefined
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })
  render(
    <QueryClientProvider client={client}>
      <Fixture defaults={defaults} complianceConfirmed={complianceConfirmed} />
    </QueryClientProvider>
  )
  return userEvent.setup()
}

function savedKeys() {
  return vi
    .mocked(api.put)
    .mock.calls.map((call) => (call[1] as { key: string }).key)
}

beforeEach(() => {
  vi.spyOn(api, 'put').mockResolvedValue({ data: { success: true } })
})

test('saves only what changed and switches the commission on last', async () => {
  const user = renderSection()
  const save = await screen.findByRole('button', { name: 'Save Changes' })

  await user.click(save)
  expect(api.put).not.toHaveBeenCalled()

  const ratio = screen.getByLabelText('Default commission ratio (%)')
  await user.clear(ratio)
  await user.type(ratio, '2.5')
  await user.click(screen.getByRole('button', { name: 'Add level' }))
  // A new level takes the next free ID, and needs a name before it is saved.
  await user.click(save)
  expect(
    await screen.findByText('Enter a name of at most 32 characters')
  ).toBeInTheDocument()
  expect(api.put).not.toHaveBeenCalled()

  const names = screen.getAllByLabelText('Level name')
  await user.type(names[1], 'Silver')
  const ratios = screen.getAllByLabelText('Ratio (%)')
  await user.clear(ratios[1])
  await user.type(ratios[1], '10')
  const spending = screen.getAllByLabelText('Invitee spending (quota)')
  await user.clear(spending[1])
  await user.type(spending[1], '500000')
  // Only the threshold the upgrade checks can be edited.
  expect(screen.getAllByLabelText('Invitees')[1]).toBeDisabled()
  await user.click(
    screen.getByRole('switch', {
      name: 'Pay inviters a share of what their invitees spend',
    })
  )
  await user.click(save)

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(3))
  expect(savedKeys()).toEqual([
    'affiliate_setting.default_ratio',
    'affiliate_setting.levels',
    'affiliate_setting.commission_enabled',
  ])
  expect(api.put).toHaveBeenCalledWith('/api/option/', {
    key: 'affiliate_setting.default_ratio',
    value: '2.5',
  })
  const levels = vi.mocked(api.put).mock.calls[1][1] as { value: string }
  expect(JSON.parse(levels.value)).toEqual([
    { id: 3, name: 'Bronze', ratio: 5, min_consumed: 0, min_invites: 0 },
    { id: 4, name: 'Silver', ratio: 10, min_consumed: 500000, min_invites: 0 },
  ])
  expect(
    screen.queryByText('Enter a name of at most 32 characters')
  ).not.toBeInTheDocument()
})

test('switching the commission off is saved first, and levels can be reordered and removed', async () => {
  const user = renderSection({
    ...saved,
    enabled: true,
    levels:
      '[{"id":1,"name":"Bronze","ratio":5,"min_consumed":0,"min_invites":0},{"id":2,"name":"Silver","ratio":10,"min_consumed":100,"min_invites":0},{"id":3,"name":"Gold","ratio":20,"min_consumed":900,"min_invites":0}]',
  })
  const save = await screen.findByRole('button', { name: 'Save Changes' })
  await user.click(
    screen.getByRole('switch', {
      name: 'Pay inviters a share of what their invitees spend',
    })
  )
  expect(screen.getByRole('button', { name: 'Move level 1 up' })).toBeDisabled()
  expect(
    screen.getByRole('button', { name: 'Move level 3 down' })
  ).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Move level 3 up' }))
  await user.click(screen.getByRole('button', { name: 'Remove level 1' }))
  await user.click(save)

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
  expect(savedKeys()).toEqual([
    'affiliate_setting.commission_enabled',
    'affiliate_setting.levels',
  ])
  const levels = vi.mocked(api.put).mock.calls[1][1] as { value: string }
  expect(
    (JSON.parse(levels.value) as { name: string }[]).map((level) => level.name)
  ).toEqual(['Gold', 'Silver'])
})

test('rejects ratios and thresholds that are out of range', async () => {
  const user = renderSection()
  const save = await screen.findByRole('button', { name: 'Save Changes' })
  const ratio = screen.getByLabelText('Default commission ratio (%)')
  await user.clear(ratio)
  await user.type(ratio, '101')
  await user.click(save)
  expect(
    await screen.findByText('Enter a ratio from 0 to 100')
  ).toBeInTheDocument()
  await user.clear(ratio)
  await user.type(ratio, '100')
  await waitFor(() =>
    expect(
      screen.queryByText('Enter a ratio from 0 to 100')
    ).not.toBeInTheDocument()
  )
  const levelRatio = screen.getByLabelText('Ratio (%)')
  await user.clear(levelRatio)
  await user.click(save)
  // The message sits under the field of the level it belongs to.
  expect(
    await screen.findByText('Enter a ratio from 0 to 100')
  ).toBeInTheDocument()
  expect(levelRatio).toHaveAttribute('aria-invalid', 'true')
  await user.type(levelRatio, '7')
  const spending = screen.getByLabelText('Invitee spending (quota)')
  await user.clear(spending)
  await user.type(spending, '1.5')
  await user.click(save)
  expect(
    await screen.findByText('Enter a whole number, 0 or more')
  ).toBeInTheDocument()
  expect(api.put).not.toHaveBeenCalled()
})

const threeLevels =
  '[{"id":1,"name":"Bronze","ratio":5,"min_consumed":0,"min_invites":0},{"id":2,"name":"Silver","ratio":10,"min_consumed":100,"min_invites":0},{"id":3,"name":"Gold","ratio":20,"min_consumed":900,"min_invites":0}]'

test('a new level never takes the ID of a level that was removed', async () => {
  const user = renderSection({ ...saved, levels: threeLevels })
  const save = await screen.findByRole('button', { name: 'Save Changes' })
  await user.click(screen.getByRole('button', { name: 'Remove level 3' }))
  await user.click(screen.getByRole('button', { name: 'Add level' }))
  await user.type(screen.getAllByLabelText('Level name')[2], 'Partner')
  await user.click(save)

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1))
  const levels = vi.mocked(api.put).mock.calls[0][1] as { value: string }
  // The inviters who held Gold, ID 3, must not hold Partner.
  expect(
    (JSON.parse(levels.value) as { id: number; name: string }[]).map(
      (level) => [level.id, level.name]
    )
  ).toEqual([
    [1, 'Bronze'],
    [2, 'Silver'],
    [4, 'Partner'],
  ])
})

test('the thresholds are saved before the basis that reads them', async () => {
  const user = renderSection({ ...saved, enabled: true, levels: threeLevels })
  const save = await screen.findByRole('button', { name: 'Save Changes' })
  // The spending threshold is not used any more: left empty, it does not
  // block the save.
  const spending = screen.getAllByLabelText('Invitee spending (quota)')
  await user.clear(spending[2])
  await user.click(
    screen.getByRole('combobox', { name: 'Automatic upgrade checks' })
  )
  await user.click(
    await screen.findByRole('option', { name: 'Number of invitees' })
  )
  const invitees = screen.getAllByLabelText('Invitees')
  expect(spending[2]).toBeDisabled()
  expect(invitees[2]).toBeEnabled()
  await user.clear(invitees[1])
  await user.type(invitees[1], '5')
  await user.clear(invitees[2])
  await user.type(invitees[2], '20')
  await user.click(save)

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
  expect(savedKeys()).toEqual([
    'affiliate_setting.levels',
    'affiliate_setting.upgrade_basis',
  ])
  const levels = vi.mocked(api.put).mock.calls[0][1] as { value: string }
  expect(
    (
      JSON.parse(levels.value) as {
        min_consumed: number
        min_invites: number
      }[]
    ).map((level) => [level.min_consumed, level.min_invites])
  ).toEqual([
    [0, 0],
    [100, 5],
    [0, 20],
  ])
})

test('a save that fails halfway keeps what was not saved', async () => {
  vi.mocked(api.put)
    .mockResolvedValueOnce({ data: { success: true } })
    .mockRejectedValueOnce(new Error('network'))
  const user = renderSection()
  const save = await screen.findByRole('button', { name: 'Save Changes' })
  const ratio = screen.getByLabelText('Default commission ratio (%)')
  await user.clear(ratio)
  await user.type(ratio, '3')
  const name = screen.getByLabelText('Level name')
  await user.clear(name)
  await user.type(name, 'Starter')
  await user.click(save)

  await waitFor(() => expect(api.put).toHaveBeenCalledTimes(2))
  await waitFor(() => expect(save).toBeEnabled())
  expect(screen.getByLabelText('Level name')).toHaveValue('Starter')
  expect(screen.getByLabelText('Default commission ratio (%)')).toHaveValue(3)
})

test('the commission cannot be switched on before the compliance confirmation', async () => {
  renderSection(saved, false)
  expect(
    await screen.findByText(
      'The commission requires compliance confirmation in Payment Gateway settings.'
    )
  ).toBeInTheDocument()
  expect(
    screen.getByRole('switch', {
      name: 'Pay inviters a share of what their invitees spend',
    })
  ).toHaveAttribute('aria-disabled', 'true')
})
