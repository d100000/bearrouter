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
import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'

import { SettingsPageProvider } from '@/features/system-settings/components/settings-page-context'
import { api } from '@/lib/api'

import type { HolidayConfig, HolidayYear } from '../api'
import { HolidaySection } from '../holiday-section'

vi.mock('@/lib/api', () => ({
  api: { get: vi.fn(), put: vi.fn() },
}))
// The drawing needs a real canvas and is checked in a browser.
vi.mock('../../lib/stage', () => ({
  HolidayStage: class {
    dispose() {}
  },
}))

const CONFIG: HolidayConfig = {
  enabled: true,
  themes: {},
  override: { theme: '', until: '' },
  amount: 'normal',
  parts: ['fall', 'pile', 'corner'],
  areas: ['public', 'auth', 'console'],
  greeting: true,
}

const YEAR: HolidayYear = {
  now: '2026-12-25T10:00',
  from: '2026-12-01T00:00',
  to: '2027-12-01T00:00',
  slots: [
    { theme: 'christmas', start: '2026-12-01T00:00', end: '2026-12-27T00:00' },
    { theme: 'newyear', start: '2026-12-27T00:00', end: '2027-01-04T00:00' },
  ],
  segments: [
    { theme: 'christmas', start: '2026-12-25T10:00', end: '2026-12-27T00:00' },
    { theme: 'newyear', start: '2026-12-27T00:00', end: '2027-01-04T00:00' },
    { theme: '', start: '2027-01-04T00:00', end: '2028-03-01T00:00' },
  ],
}

const put = vi.mocked(api.put)
const get = vi.mocked(api.get)

beforeEach(() => {
  get.mockReset().mockImplementation(async (url) => ({
    data: { success: true, data: url.endsWith('/preview') ? YEAR : CONFIG },
  }))
  put.mockReset().mockResolvedValue({ data: { success: true } })
})

async function renderPage() {
  const actions = document.body.appendChild(document.createElement('div'))
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SettingsPageProvider actionsContainer={actions}>
        <HolidaySection />
      </SettingsPageProvider>
    </QueryClientProvider>
  )
  await screen.findByRole('table')
}

function getRow(theme: string) {
  return screen.getByRole('row', { name: new RegExp(theme) })
}

test('the page says what is on now and what comes next', async () => {
  await renderPage()

  const now = within(screen.getByRole('region', { name: 'Current style' }))
  expect(now.getByText('Christmas')).toBeInTheDocument()
  expect(now.getByText('Dec 26, 2026')).toBeInTheDocument()
  expect(now.getByText(/New Year.*, from Dec 27, 2026/)).toBeInTheDocument()
  expect(getRow('Christmas')).toHaveTextContent('On now')
  expect(getRow("New Year's Day")).toHaveTextContent('in 2 days')
})

test('the year shows one row until every theme is asked for', async () => {
  await renderPage()

  const open = screen.getByRole('button', { name: 'Show every theme' })
  expect(open).toHaveAttribute('aria-expanded', 'false')
  expect(screen.getByText('Shown on the site')).toBeInTheDocument()

  await userEvent.click(open)

  expect(
    screen.getByRole('button', { name: 'Hide the themes' })
  ).toHaveAttribute('aria-expanded', 'true')
})

test('a theme can be turned off, with the effect shown before saving', async () => {
  await renderPage()
  const save = screen.getByRole('button', { name: 'Save Changes' })
  expect(save).toBeDisabled()

  await userEvent.click(within(getRow('Christmas')).getByRole('switch'))

  await vi.waitFor(() => {
    const params = get.mock.lastCall?.[1]?.params as { setting: string }
    expect(JSON.parse(params.setting).themes.christmas.disabled).toBe(true)
  })
  expect(put).not.toHaveBeenCalled()

  await userEvent.click(save)
  expect(put).toHaveBeenCalledWith(
    '/api/holiday/admin/config',
    expect.objectContaining({
      themes: { christmas: expect.objectContaining({ disabled: true }) },
    })
  )
})

test('the greeting can be taken off, with the preview following', async () => {
  await renderPage()
  const now = within(screen.getByRole('region', { name: 'Current style' }))
  expect(now.getByText('Merry Christmas')).toBeInTheDocument()

  await userEvent.click(
    screen.getByRole('switch', { name: 'Holiday greeting below the site name' })
  )

  expect(now.queryByText('Merry Christmas')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }))
  expect(put).toHaveBeenCalledWith(
    '/api/holiday/admin/config',
    expect.objectContaining({ greeting: false })
  )
})

test('switching now goes live without the other unsaved changes', async () => {
  await renderPage()
  await userEvent.click(within(getRow('Christmas')).getByRole('switch'))

  await userEvent.selectOptions(screen.getByLabelText('Style'), 'Halloween')
  fireEvent.change(screen.getByLabelText('Show until'), {
    target: { value: '2026-12-31T18:00' },
  })
  await userEvent.click(screen.getByRole('button', { name: 'Switch now' }))

  expect(put).toHaveBeenCalledWith('/api/holiday/admin/config', {
    ...CONFIG,
    override: { theme: 'halloween', until: '2026-12-31T18:00' },
  })
  await vi.waitFor(() =>
    expect(screen.getByRole('button', { name: 'Save Changes' })).toBeEnabled()
  )
})

test('own dates must end after they start', async () => {
  await renderPage()
  await userEvent.click(
    screen.getByRole('button', { name: 'Edit dates: Christmas' })
  )
  const dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(dialog.getByRole('tab', { name: 'Own dates' }))
  // They begin as the dates of the holiday.
  expect(dialog.getByLabelText('Start time')).toHaveValue('2026-12-01T00:00')

  const end = dialog.getByLabelText('End time')
  fireEvent.change(end, { target: { value: '2026-11-30T00:00' } })
  expect(dialog.getByRole('alert')).toHaveTextContent(
    'The end must be after the start'
  )
  expect(dialog.getByRole('button', { name: 'Done' })).toBeDisabled()

  fireEvent.change(end, { target: { value: '2026-12-28T12:00' } })
  await userEvent.click(dialog.getByRole('button', { name: 'Done' }))
  expect(getRow('Christmas')).toHaveTextContent('Own dates, every year')
})
