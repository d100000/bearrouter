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
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import i18next from 'i18next'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api } from '@/lib/api'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import { ServerTraffic } from '..'
import { serverTraffic } from './fixture'

let client: QueryClient

beforeEach(() => {
  client = new QueryClient()
  useAuthStore
    .getState()
    .auth.setUser({ id: 1, username: 'root', role: ROLE.SUPER_ADMIN })
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: serverTraffic },
  })
  vi.spyOn(api, 'put').mockRejectedValue(new Error('Unexpected save'))
})

afterEach(async () => {
  cleanup()
  client.clear()
  useAuthStore.getState().auth.reset()
  vi.useRealTimers()
  vi.restoreAllMocks()
  await i18next.changeLanguage('en')
})

function renderMonitor() {
  return render(
    <QueryClientProvider client={client}>
      <ServerTraffic />
    </QueryClientProvider>
  )
}

describe('server traffic', () => {
  it('does not fetch or render server traffic for a non-root administrator', () => {
    useAuthStore
      .getState()
      .auth.setUser({ id: 2, username: 'admin', role: ROLE.ADMIN })
    renderMonitor()
    expect(
      screen.queryByRole('region', { name: 'Server traffic' })
    ).not.toBeInTheDocument()
    expect(api.get).not.toHaveBeenCalled()
  })

  it('shows directional totals, the selected usage and the monthly reset in the server offset', async () => {
    renderMonitor()
    const bar = await screen.findByRole('progressbar', { name: 'Cycle usage' })
    expect(bar).toHaveAttribute('aria-valuenow', '84.5')
    expect(screen.getByText('68.5 GB')).toBeVisible()
    expect(screen.getByText('16 GB')).toBeVisible()
    expect(screen.getByText('5.2 GB')).toBeVisible()
    expect(screen.getByText(/Remaining.*15.5 GB/)).toBeVisible()
    expect(
      screen.getByText(/Next reset.*May 1, 2026.*00:00.*UTC\+08:00/)
    ).toBeVisible()
    expect(screen.getByRole('status')).toHaveTextContent(
      'Warning threshold reached'
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Projected usage exceeds the monthly limit.'
    )
  })

  it('formats data in the active interface language and safely falls back for unknown locale codes', async () => {
    renderMonitor()
    await screen.findByText('84.5 GB')
    for (const language of [
      'zhCN',
      'zhTW',
      'en',
      'fr',
      'ru',
      'vi',
      'ja',
      'not_an_intl_tag',
    ]) {
      await act(() => i18next.changeLanguage(language))
      expect(screen.getByText(/^84[,.]5 GB$/)).toBeVisible()
    }
    await act(() => i18next.changeLanguage('fr'))
    expect(screen.getByText('84,5 GB')).toBeVisible()
  })

  it('pins the current node on minute polls and marks stale partial samples without forecasting', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    renderMonitor()
    await screen.findByText('84.5 GB')
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          ...serverTraffic,
          partial: true,
          server_time: serverTraffic.last_sample_at + 121,
        },
      },
    })
    await act(() => vi.advanceTimersByTimeAsync(60_000))
    expect(await screen.findByText('Updates paused')).toBeVisible()
    expect(api.get).toHaveBeenLastCalledWith(
      '/api/performance/traffic',
      expect.objectContaining({ params: { node: 'gateway-a' } })
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Some samples are missing.'
    )
    expect(screen.queryByText('125 GB')).not.toBeInTheDocument()
  })

  it('allows retry after an unavailable response and distinguishes missing samples from zero', async () => {
    const user = userEvent.setup()
    vi.mocked(api.get)
      .mockResolvedValueOnce({ data: { success: false } })
      .mockResolvedValueOnce({
        data: {
          success: true,
          data: {
            ...serverTraffic,
            observed_since: 0,
            last_sample_at: 0,
            used_bytes: 0,
            interfaces: [],
            nodes: ['gateway-a'],
            status: 'unlimited',
            config: { ...serverTraffic.config, limit_gb: 0 },
          },
        },
      })
    renderMonitor()
    expect(
      screen.getByRole('button', { name: 'Traffic settings' })
    ).toBeDisabled()
    await screen.findByText('Unable to load server traffic')
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(await screen.findByText('Waiting for samples')).toBeVisible()
    expect(screen.queryByText('0 B')).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(
      screen.queryByRole('combobox', { name: 'Node' })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Traffic settings' })
    ).toBeEnabled()
  })

  it('keeps long node and interface names inside the summary on narrow screens', async () => {
    const node = `edge-server-${'a'.repeat(120)}`
    const device = `ethernet-${'b'.repeat(80)}`
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: { ...serverTraffic, node, nodes: [node], interfaces: [device] },
      },
    })
    renderMonitor()
    expect(await screen.findByText(node)).toHaveClass('break-all')
    expect(screen.getByText(new RegExp(device))).toHaveClass('break-all')
  })

  it('keeps node selection available after a failed switch without showing the previous usage', async () => {
    const user = userEvent.setup()
    renderMonitor()
    const select = await screen.findByRole('combobox', { name: 'Node' })
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Unavailable'))
    await user.selectOptions(select, 'gateway-b')
    await screen.findByText('Unable to load server traffic')
    expect(screen.queryByText('84.5 GB')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Traffic settings' })
    ).toBeDisabled()
    await user.selectOptions(select, 'gateway-a')
    expect(await screen.findByText('84.5 GB')).toBeVisible()
  })

  it('keeps the chosen node when navigating between monitors and resets it with the session cache', async () => {
    const user = userEvent.setup()
    const first = renderMonitor()
    const select = await screen.findByRole('combobox', { name: 'Node' })
    vi.mocked(api.get).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          ...serverTraffic,
          node: 'gateway-b',
          used_bytes: 40_000_000_000,
          status: 'normal',
        },
      },
    })
    await user.selectOptions(select, 'gateway-b')
    await screen.findByText('40 GB')
    first.unmount()

    const next = renderMonitor()
    expect(screen.getByRole('combobox', { name: 'Node' })).toHaveValue(
      'gateway-b'
    )
    expect(screen.getByText('40 GB')).toBeVisible()
    next.unmount()

    client.clear()
    renderMonitor()
    expect(await screen.findByRole('combobox', { name: 'Node' })).toHaveValue(
      'gateway-a'
    )
    expect(screen.getByText('84.5 GB')).toBeVisible()
  })

  it('switches nodes and applies the selected directions and reset schedule only to the edited server', async () => {
    const user = userEvent.setup()
    renderMonitor()
    const select = await screen.findByRole('combobox', { name: 'Node' })
    const other = {
      ...serverTraffic,
      node: 'gateway-b',
      config: { ...serverTraffic.config, limit_gb: 0 },
      status: 'unlimited',
    }
    vi.mocked(api.get).mockResolvedValue({
      data: { success: true, data: other },
    })
    await user.selectOptions(select, 'gateway-b')
    expect(await screen.findByText('No traffic limit')).toBeVisible()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
    expect(api.get).toHaveBeenLastCalledWith(
      '/api/performance/traffic',
      expect.objectContaining({ params: { node: 'gateway-b' } })
    )
    await user.click(screen.getByRole('button', { name: 'Traffic settings' }))
    const form = within(screen.getByRole('dialog'))
    expect(form.getByText(/hold the default route/)).toBeVisible()
    const limit = form.getByLabelText('Monthly traffic limit (GB)')
    await user.clear(limit)
    await user.type(limit, '60.125')
    await user.click(form.getByRole('checkbox', { name: 'Inbound traffic' }))
    await user.click(form.getByRole('switch', { name: 'Send traffic alerts' }))
    fireEvent.change(form.getByLabelText('Monthly reset day'), {
      target: { value: '31' },
    })
    fireEvent.change(form.getByLabelText('Reset time'), {
      target: { value: '18:43' },
    })
    await user.selectOptions(form.getByLabelText('UTC offset'), '-210')
    fireEvent.change(form.getByLabelText('Warning threshold (%)'), {
      target: { value: '70' },
    })
    const config = {
      ...other.config,
      limit_gb: 60.125,
      download: false,
      reset_day: 31,
      reset_time: '18:43',
      utc_offset_minutes: -210,
      warning_percent: 70,
      notify: false,
    }
    vi.mocked(api.put).mockResolvedValueOnce({
      data: {
        success: true,
        data: {
          ...other,
          config,
          used_bytes: other.uploaded_bytes,
          status: 'exceeded',
        },
      },
    })
    await user.click(form.getByRole('button', { name: 'Save' }))
    await screen.findByText('Traffic limit reached')
    expect(api.put).toHaveBeenCalledWith('/api/performance/traffic', {
      node: 'gateway-b',
      config,
    })
    expect(screen.getByText('Upload only')).toBeVisible()
    expect(screen.getByText('/ 60.125 GB')).toBeVisible()
    expect(screen.getByText(/Remaining.*0 B/)).toBeVisible()
    expect(screen.getByRole('progressbar')).toHaveAttribute(
      'aria-valuenow',
      '100'
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('keeps the dialog open and locks changes while a save is pending', async () => {
    const user = userEvent.setup()
    vi.mocked(api.put).mockImplementationOnce(
      () => new Promise(() => undefined)
    )
    renderMonitor()
    await screen.findByText('84.5 GB')
    await user.click(screen.getByRole('button', { name: 'Traffic settings' }))
    const form = within(screen.getByRole('dialog'))
    expect(form.getByRole('group', { name: 'Traffic to count' })).toHaveClass(
      'grid-cols-2'
    )
    await user.click(form.getByRole('button', { name: 'Save' }))
    expect(
      await form.findByRole('button', { name: 'Saving...' })
    ).toBeDisabled()
    expect(form.getByLabelText('Monthly traffic limit (GB)')).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(screen.getByRole('dialog')).toBeVisible()
  })

  it('blocks invalid settings and keeps edits after a failed save or a background refresh', async () => {
    const user = userEvent.setup()
    vi.spyOn(toast, 'error')
    renderMonitor()
    await screen.findByText('84.5 GB')
    await user.click(screen.getByRole('button', { name: 'Traffic settings' }))
    const form = within(screen.getByRole('dialog'))
    const limit = form.getByLabelText('Monthly traffic limit (GB)')
    const day = form.getByLabelText('Monthly reset day')
    const warn = form.getByLabelText('Warning threshold (%)')
    fireEvent.change(limit, { target: { value: '0.0001' } })
    fireEvent.change(day, { target: { value: '32' } })
    fireEvent.change(warn, { target: { value: '100' } })
    await user.click(form.getByRole('checkbox', { name: 'Outbound traffic' }))
    await user.click(form.getByRole('checkbox', { name: 'Inbound traffic' }))
    await user.click(form.getByRole('button', { name: 'Save' }))
    expect(await form.findByText('Select at least one direction')).toBeVisible()
    for (const field of [limit, day, warn]) expect(field).toBeInvalid()
    expect(api.put).not.toHaveBeenCalled()
    fireEvent.change(limit, { target: { value: '101' } })
    fireEvent.change(day, { target: { value: '1' } })
    fireEvent.change(warn, { target: { value: '75' } })
    await user.click(form.getByRole('checkbox', { name: 'Outbound traffic' }))
    await waitFor(() =>
      expect(
        form.queryByText('Select at least one direction')
      ).not.toBeInTheDocument()
    )
    await act(() => client.refetchQueries())
    expect(limit).toHaveValue(101)
    vi.mocked(api.put).mockResolvedValueOnce({
      data: { success: false, message: 'Save failed' },
    })
    await user.click(form.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Save failed'))
    expect(limit).toHaveValue(101)
    expect(form.getByRole('button', { name: 'Save' })).toBeEnabled()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
