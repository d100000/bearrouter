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
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  mockApi,
  renderAdminPage,
} from '@/features/subscriptions/__tests__/render-admin-page'

import { Inspection } from '../index'
import { getInternalLink } from '../lib/labels'
import type { InspectionReport } from '../types'

afterEach(() => vi.restoreAllMocks())

const report: InspectionReport = {
  id: 2,
  status: 'succeeded',
  level: 'warning',
  started_at: 1_797_000_000,
  finished_at: 1_797_000_060,
  window_start: 1_796_913_600,
  window_end: 1_797_000_000,
  trigger: 'schedule',
  model: '',
  finding_count: 2,
  summary: 'Two things need a look.',
  error: '',
  size_bytes: 2048,
  quota: 0,
}

function setUp() {
  return mockApi({
    '/api/inspection/reports': {
      page: 1,
      page_size: 15,
      total: 2,
      items: [
        report,
        { ...report, id: 1, status: 'failed', error: 'The model timed out' },
      ],
    },
    '/api/inspection/reports/1': {
      ...report,
      id: 1,
      status: 'failed',
      findings: [
        {
          scope: 'errors',
          level: 'critical',
          title: 'Half of the requests fail',
          detail: '',
          metric: '50%',
          action: '',
          link: '',
        },
      ],
    },
    '/api/inspection/reports/2': {
      ...report,
      findings: [
        {
          scope: 'channels',
          level: 'critical',
          title: 'A channel is disabled',
          detail: '',
          metric: '',
          action: 'Turn it on again',
          link: '/channels',
        },
        {
          scope: 'abuse',
          level: 'info',
          title: 'Many addresses',
          detail: '',
          metric: '40 IP',
          action: '',
          link: 'https://example.test/',
        },
      ],
    },
    '/api/inspection/config': {
      enabled: false,
      channel_id: 7,
      model: 'gpt-5',
      run_at: '04:00',
      window_hours: 24,
      retention: 30,
      language: 'zh-CN',
      scopes: ['errors'],
      channels: [
        { id: 7, name: 'Main', models: ['gpt-5'] },
        { id: 8, name: 'Backup', models: ['claude'] },
      ],
    },
  })
}

describe('inspection', () => {
  it('groups findings by area, links inside the site only and shows failures', async () => {
    const user = userEvent.setup()
    setUp()
    renderAdminPage('/inspection', Inspection)

    expect(
      await screen.findByRole('heading', { name: 'Channels and cost' })
    ).toBeVisible()
    expect(screen.getAllByRole('link', { name: 'View details' })).toHaveLength(
      1
    )

    const list = screen.getByRole('list', { name: 'Reports' })
    await user.click(within(list).getByRole('button', { name: /Failed/ }))
    expect(screen.getByText('The model timed out')).toBeVisible()
    expect(await screen.findByText('Half of the requests fail')).toBeVisible()
  })

  it('offers only the models of the chosen channel and saves the settings', async () => {
    const user = userEvent.setup()
    const { put } = setUp()
    renderAdminPage('/inspection', Inspection)
    await user.click(await screen.findByRole('tab', { name: 'Settings' }))

    await user.selectOptions(
      await screen.findByRole('combobox', { name: 'Channel' }),
      'Backup'
    )
    const model = screen.getByRole('combobox', { name: 'Model' })
    expect(within(model).queryByRole('option', { name: 'gpt-5' })).toBeNull()
    await user.selectOptions(model, 'claude')
    await user.click(screen.getByRole('checkbox', { name: 'Subscriptions' }))
    await user.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(put).toHaveBeenCalledWith('/api/inspection/config', {
        enabled: false,
        channel_id: 8,
        model: 'claude',
        run_at: '04:00',
        window_hours: 24,
        retention: 30,
        language: 'zh-CN',
        scopes: ['errors', 'subscriptions'],
      })
    )
  })

  it.each([
    ['/usage-logs/common?username=a', true],
    ['//example.test', false],
    ['/\\example.test', false],
    ['javascript:alert(1)', false],
    ['', false],
  ])('accepts %s as a link of this site: %s', (link, accepted) => {
    expect(getInternalLink(link)).toBe(accepted ? link : null)
  })
})
