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
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

import { useNotificationStore } from '@/stores/notification-store'

import { GlobalNotificationList } from '../list'

const NOW = new Date('2026-12-20T12:00:00Z')

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
  localStorage.clear()
  useNotificationStore.setState({ dismissedGlobalNotificationKeys: [] })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('global notifications', () => {
  test('a banner inside its display period is shown with its title and text', () => {
    render(
      <GlobalNotificationList
        items={[
          {
            id: 1,
            title: 'Maintenance tonight',
            content: 'The gateway restarts at 23:00.',
            type: 'warning',
            display: 'banner',
            startAt: '2026-12-20T00:00:00Z',
            endAt: '2026-12-21T00:00:00Z',
          },
        ]}
      />
    )

    const region = screen.getByRole('region', { name: 'Site notifications' })
    expect(within(region).getByText('Maintenance tonight')).toBeVisible()
    expect(
      within(region).getByText('The gateway restarts at 23:00.')
    ).toBeVisible()
  })

  test('notifications that have not started or have ended are hidden', () => {
    render(
      <GlobalNotificationList
        items={[
          {
            id: 1,
            content: 'Starts tomorrow',
            startAt: '2026-12-21T00:00:00Z',
          },
          { id: 2, content: 'Ended yesterday', endAt: '2026-12-19T00:00:00Z' },
          { id: 3, content: '   ' },
        ]}
      />
    )

    expect(screen.queryByText('Starts tomorrow')).not.toBeInTheDocument()
    expect(screen.queryByText('Ended yesterday')).not.toBeInTheDocument()
    expect(screen.queryByRole('region')).not.toBeInTheDocument()
  })

  test('dismissing a banner hides it until its text changes', async () => {
    const user = userEvent.setup()
    const item = {
      id: 7,
      content: 'Prices change on Monday',
      display: 'banner',
    }
    const view = render(<GlobalNotificationList items={[item]} />)

    await user.click(
      screen.getByRole('button', { name: 'Dismiss notification' })
    )
    expect(
      screen.queryByText('Prices change on Monday')
    ).not.toBeInTheDocument()

    view.rerender(<GlobalNotificationList items={[item]} />)
    expect(
      screen.queryByText('Prices change on Monday')
    ).not.toBeInTheDocument()

    view.rerender(
      <GlobalNotificationList
        items={[{ ...item, content: 'Prices change on Tuesday' }]}
      />
    )
    expect(screen.getByText('Prices change on Tuesday')).toBeVisible()
  })

  test('a popup opens as a dialog and stays closed after it is acknowledged', async () => {
    const user = userEvent.setup()
    render(
      <GlobalNotificationList
        items={[
          {
            id: 3,
            title: 'New terms',
            content: 'Please read the new terms.',
            display: 'popup',
          },
        ]}
      />
    )

    const dialog = screen.getByRole('dialog', { name: 'New terms' })
    expect(within(dialog).getByText('Please read the new terms.')).toBeVisible()

    await user.click(within(dialog).getByRole('button', { name: 'Got it' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  test('a popup waits for the current list, a banner does not', () => {
    const items = [
      { id: 1, content: 'Banner from the last visit', display: 'banner' },
      { id: 2, content: 'Popup from the last visit', display: 'popup' },
    ]
    const { rerender } = render(
      <GlobalNotificationList items={items} fresh={false} />
    )
    expect(screen.getByText('Banner from the last visit')).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    rerender(<GlobalNotificationList items={items} fresh />)
    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Popup from the last visit'
    )
  })

  test('at most three banners are shown at once', () => {
    render(
      <GlobalNotificationList
        items={[1, 2, 3, 4].map((id) => ({ id, content: `Notice ${id}` }))}
      />
    )

    expect(screen.getAllByRole('status')).toHaveLength(3)
    expect(screen.queryByText('Notice 4')).not.toBeInTheDocument()
  })
})
