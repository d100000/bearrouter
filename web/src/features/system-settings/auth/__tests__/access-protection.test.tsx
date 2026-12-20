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
import { expect, it, vi } from 'vitest'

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
      name: 'Check typing and pointer movement at sign-up',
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
    name: 'Check typing and pointer movement at sign-up',
  })
  expect(behaviour).not.toHaveAttribute('aria-disabled', 'true')
  await user.click(
    screen.getByRole('switch', {
      name: 'Ask an arithmetic question at sign-up',
    })
  )
  expect(behaviour).toHaveAttribute('aria-disabled', 'true')
})
