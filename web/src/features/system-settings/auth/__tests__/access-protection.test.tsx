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
import { useState, type ComponentProps } from 'react'
import { toast } from 'sonner'
import { beforeEach, expect, it, vi } from 'vitest'

import type { EmailOverview } from '@/features/auth-cooldown/api'
import { api } from '@/lib/api'

import { SettingsPageProvider } from '../../components/settings-page-context'
import type { UpdateOptionRequest } from '../../types'
import { AccessProtectionSection } from '../access-protection-section'

type Saved = ComponentProps<typeof AccessProtectionSection>['defaultValues']

const saved: Saved = {
  'auth_protection.cooldown_enabled': true,
  'auth_protection.failure_threshold': 10,
  'auth_protection.first_cooldown_minutes': 15,
  'auth_protection.repeat_cooldown_minutes': 180,
  'auth_protection.register_challenge_enabled': true,
  'auth_protection.register_behavior_enabled': true,
  'auth_protection.email_recipient_interval': 60,
  'auth_protection.email_recipient_hourly': 3,
  'auth_protection.email_recipient_daily': 5,
  'auth_protection.email_source_hourly': 10,
  'auth_protection.email_source_daily': 30,
  'auth_protection.email_domain_hourly': 20,
  'auth_protection.email_unused_min_sent': 30,
  'auth_protection.email_used_min_percent': 30,
  'auth_protection.email_volume_min': 100,
  'auth_protection.email_volume_multiple': 5,
  'auth_protection.email_escalation_enabled': false,
}

function Fixture() {
  const [container, setContainer] = useState<HTMLDivElement | null>(null)
  const [client] = useState(
    () => new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  )
  return (
    <QueryClientProvider client={client}>
      <div ref={setContainer} />
      <SettingsPageProvider actionsContainer={container}>
        {/* A new object on every render, as the settings page passes it. */}
        <AccessProtectionSection defaultValues={{ ...saved }} />
      </SettingsPageProvider>
    </QueryClientProvider>
  )
}

const overview: EmailOverview = {
  totals: [
    { purpose: 'signup', outcome: 'sent', risk: '', total: 40 },
    { purpose: 'signup', outcome: 'sent', risk: 'source', total: 7 },
    { purpose: 'signup', outcome: 'limited', risk: '', total: 3 },
    { purpose: 'password_reset', outcome: 'sent', risk: '', total: 2 },
  ],
  signup_sent: 45,
  signup_used: 9,
  active: {
    id: 1,
    reason: 'codes_unused',
    sent: 45,
    used: 9,
    started_at: 1798400000,
    ends_at: 1798403600,
  },
  alerts: [],
  enforced: false,
  third_party: false,
}

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: overview },
  })
})

it('shows what the email limits did and that nothing is refused yet', async () => {
  render(<Fixture />)
  const section = await screen.findByRole('region', {
    name: 'Account emails in the last 24 hours',
  })
  expect(section).toHaveTextContent('Sent49')
  expect(section).toHaveTextContent('Refused3')
  expect(section).toHaveTextContent('Would have been refused7')
  expect(section).toHaveTextContent('Sign-up codes entered20%')
  expect(section).toHaveTextContent('45 sign-up codes sent, 9 entered')
  expect(section).toHaveTextContent('Nothing is refused')
  expect(section).toHaveTextContent('No third-party sign-in is set up')
})

function mockPut() {
  return vi
    .spyOn(api, 'put')
    .mockResolvedValue({ data: { success: true, message: '' } })
}

it('saves only the protection settings that were changed', async () => {
  const put = mockPut()
  const user = userEvent.setup()
  render(<Fixture />)

  const threshold = screen.getByRole('spinbutton', {
    name: 'Failures before a cooldown',
  })
  await user.clear(threshold)
  await user.type(threshold, '3')
  await user.click(
    screen.getByRole('switch', {
      name: 'Check typing and pointer movement',
    })
  )
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))

  await waitFor(() => expect(put).toHaveBeenCalledTimes(2))
  expect(put.mock.calls.map(([, body]) => body as UpdateOptionRequest)).toEqual(
    [
      { key: 'auth_protection.failure_threshold', value: '3' },
      { key: 'auth_protection.register_behavior_enabled', value: 'false' },
    ]
  )
})

it('saves nothing when no setting was changed or a number is out of range', async () => {
  const put = mockPut()
  const info = vi.spyOn(toast, 'info')
  const user = userEvent.setup()
  render(<Fixture />)

  await user.click(screen.getByRole('button', { name: 'Save Changes' }))
  await waitFor(() => expect(info).toHaveBeenCalledWith('No changes to save'))

  const first = screen.getByRole('spinbutton', {
    name: 'First cooldown (minutes)',
  })
  await user.clear(first)
  await user.type(first, '0')
  await user.click(screen.getByRole('button', { name: 'Save Changes' }))
  expect(
    await screen.findByText('Enter a number from 1 to 43200')
  ).toBeVisible()
  expect(put).not.toHaveBeenCalled()
})

it('switches the behaviour check off with the question it depends on', async () => {
  mockPut()
  const user = userEvent.setup()
  render(<Fixture />)

  const behaviour = screen.getByRole('switch', {
    name: 'Check typing and pointer movement',
  })
  expect(behaviour).not.toHaveAttribute('aria-disabled', 'true')
  await user.click(
    screen.getByRole('switch', {
      name: 'Ask an arithmetic question',
    })
  )
  expect(behaviour).toHaveAttribute('aria-disabled', 'true')
})
