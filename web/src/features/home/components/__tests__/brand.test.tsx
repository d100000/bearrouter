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
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { createRef, type ComponentProps, type ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

import { HolidayProvider } from '@/features/holiday'
import { api } from '@/lib/api'
import { SITE_NAME as DEFAULT_SITE_NAME } from '@/lib/constants'
import { useSystemConfigStore } from '@/stores/system-config-store'

import { Assurance } from '../assurance'
import { Closing } from '../closing'
import { Hero } from '../hero'

// The buttons need no router here: a link is rendered as a plain anchor.
vi.mock('@tanstack/react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-router')>()),
  Link: (props: ComponentProps<'a'> & { to: string }) => {
    const { to, ...anchor } = props
    return <a {...anchor} href={to} />
  },
}))

const SITE_NAME = 'Acme Router'

function renderOnSite(children: ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
}

beforeEach(() => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: { system_name: SITE_NAME } },
  })
  useSystemConfigStore.getState().setConfig({ systemName: SITE_NAME })
})

afterEach(() => {
  vi.restoreAllMocks()
  useSystemConfigStore.getState().setConfig({ systemName: DEFAULT_SITE_NAME })
  window.localStorage.clear()
})

test('the first screen leads with the slogan and names the site beside it', () => {
  renderOnSite(<Hero bearRef={createRef()} bearPicture={false} />)

  expect(
    screen.getByRole('heading', {
      level: 1,
      name: 'Stronger models. Smaller bills.',
    })
  ).toBeInTheDocument()
  expect(screen.getByText(SITE_NAME)).toBeInTheDocument()
})

test('the first screen holds the slogan, one sentence and two ways on, and no list', () => {
  renderOnSite(<Hero bearRef={createRef()} bearPicture={false} />)

  expect(
    screen.getAllByRole('button').map((button) => button.textContent)
  ).toEqual(['Get started', 'See plans'])
  expect(screen.queryByRole('list')).toBeNull()
})

test('the slogan that the page draws before its scripts stands where the first screen puts it', () => {
  const page = new DOMParser().parseFromString(
    readFileSync(resolve(process.cwd(), 'index.html'), 'utf8'),
    'text/html'
  )
  const shell = page.querySelector('#page-shell')
  const { container } = renderOnSite(
    <Hero bearRef={createRef()} bearPicture={false} />
  )

  // Every box from the screen down to the texts, by its classes.
  const boxes = (root: Element | null, text: string) => {
    const classes: string[][] = []
    for (
      let box = root?.querySelector(text) ?? null;
      box && box !== root;
      box = box.parentElement
    ) {
      classes.push([...box.classList].sort())
    }
    return classes
  }
  for (const text of ['h1 .rise-line + .rise-line > span', '.hero-lead']) {
    expect(boxes(shell, text).length).toBeGreaterThan(3)
    expect(boxes(shell, text)).toEqual(boxes(container, text))
  }
  expect(
    [...(shell?.querySelector('.type-eyebrow')?.classList ?? [])].filter(
      (name) => name !== 'invisible'
    )
  ).toEqual(
    [...(container.querySelector('.type-eyebrow')?.classList ?? [])].filter(
      (name) => name !== 'text-primary' && name !== 'rise-in'
    )
  )
})

test('the first screen takes the place of that slogan and goes on from its moment', () => {
  const shell = document.createElement('div')
  shell.id = 'page-shell'
  shell.dataset.shownAt = String(performance.now() - 2000)
  document.body.append(shell)

  const { container } = renderOnSite(
    <Hero bearRef={createRef()} bearPicture={false} />
  )

  expect(shell.isConnected).toBe(false)
  const begun = container
    .querySelector<HTMLElement>('h1')
    ?.parentElement?.style.getPropertyValue('--rise-begun')
  expect(Number.parseFloat(begun ?? '')).toBeGreaterThanOrEqual(2)
})

test('on a holiday nothing lies on the slogan or the way in of the first screen, the last screen takes it', () => {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity } },
  })
  client.setQueryData(['status'], {
    system_name: SITE_NAME,
    holiday: {
      amount: 'normal',
      parts: ['fall', 'pile'],
      areas: ['public'],
      themes: [{ theme: 'newyear', at: Date.now() / 1000 - 3600 }],
    },
  })
  const { container } = render(
    <QueryClientProvider client={client}>
      <HolidayProvider area='public'>
        <Hero bearRef={createRef()} bearPicture={false} />
        <Closing bearRef={createRef()} bearPicture={false} />
      </HolidayProvider>
    </QueryClientProvider>
  )

  const [first, last] = screen.getAllByRole('button', { name: 'Get started' })
  expect(
    screen.getByRole('heading', { level: 1 }).querySelector('canvas')
  ).toBeNull()
  expect(first.querySelector('canvas')).toBeNull()
  expect(last.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true')
  expect(container.querySelectorAll('canvas').length).toBeGreaterThan(0)
})

test('the page promises a stable service from official sources, the uptime first', () => {
  renderOnSite(<Assurance />)

  const figures = screen
    .getAllByRole('definition')
    .map((item) => item.textContent)
  expect(figures[0]).toBe('99.99%')
  expect(figures).toContain('100%')
  expect(figures).toContain('24 hours')
  expect(
    screen.getByText(
      'Every model comes from its official source and is never faked.'
    )
  ).toBeInTheDocument()
})

test('the last screen is headed by the name of the site, under both halves of the slogan', () => {
  renderOnSite(<Closing bearRef={createRef()} bearPicture={false} />)

  expect(
    screen.getByRole('heading', { level: 2, name: SITE_NAME })
  ).toBeInTheDocument()
  expect(screen.getByText(/Stronger models.*Smaller bills/)).toBeInTheDocument()
})

test('the picture of the bear stands in only where the blocks cannot be drawn', () => {
  const bear = () => document.querySelector('img[src="/brand/bear-mark.svg"]')
  renderOnSite(<Closing bearRef={createRef()} bearPicture={false} />)
  expect(bear()).toBeNull()

  cleanup()
  renderOnSite(<Closing bearRef={createRef()} bearPicture />)
  expect(bear()).not.toBeNull()
})
