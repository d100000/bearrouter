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
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, expect, it, vi } from 'vitest'

import { Toaster } from '@/components/ui/sonner'
import { api } from '@/lib/api'
import { STATUS_QUERY_KEY } from '@/lib/status-query'
import { useAuthStore } from '@/stores/auth-store'

import { formatCooldown, readAuthCooldownSeconds } from '../lib/auth-cooldown'
import { createSignupBehaviorRecorder } from '../lib/signup-behavior'
import { UserAuthForm } from '../sign-in/components/user-auth-form'
import { SignUp } from '../sign-up'

async function renderAuthPage(
  page: () => React.ReactNode,
  entry = '/',
  emailVerification = false
) {
  const client = new QueryClient()
  client.setQueryData(STATUS_QUERY_KEY, {
    email_verification: emailVerification,
  })
  const router = createRouter({
    routeTree: createRootRoute({ component: page }),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  )
  await screen.findByRole('button', { name: /Create account|Sign in/ })
  return router
}

function mockChallenges() {
  let issued = 0
  return vi.spyOn(api, 'get').mockImplementation(async () => {
    issued += 1
    return {
      data: {
        success: true,
        data: {
          enabled: true,
          behavior: true,
          token: `token-${issued}`,
          question: issued === 1 ? '12 + 30' : '6 × 7',
          expires_in: 600,
        },
      },
    }
  })
}

async function fillAccount(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByRole('textbox', { name: 'Username' }), 'newuser')
  await user.type(screen.getByLabelText('Password'), 'long-enough-password')
  await user.type(
    screen.getByLabelText('Confirm password'),
    'long-enough-password'
  )
}

afterEach(() => {
  toast.dismiss()
  useAuthStore.getState().auth.reset()
  vi.restoreAllMocks()
})

it('reads a cooldown from a refused response and formats the time left', () => {
  expect(
    readAuthCooldownSeconds({ code: 'auth_cooldown', cooldown_seconds: 899.2 })
  ).toBe(900)
  expect(readAuthCooldownSeconds({ code: 'other', cooldown_seconds: 60 })).toBe(
    0
  )
  expect(readAuthCooldownSeconds({ code: 'auth_cooldown' })).toBe(0)
  expect(readAuthCooldownSeconds(null)).toBe(0)
  expect(formatCooldown(75)).toBe('1:15')
  expect(formatCooldown(10800)).toBe('3:00:00')
  expect(formatCooldown(-5)).toBe('0:00')
})

it('records typed characters, pasted text and the pointer path without the characters themselves', () => {
  const recorder = createSignupBehaviorRecorder(1000)
  recorder.keyDown('Digit4', 2000)
  recorder.input('insertText', 1, 1, 2001)
  recorder.keyUp('Digit4', 2090)
  recorder.keyDown('Digit2', 2200)
  recorder.input('insertText', 1, 2, 2201)
  recorder.keyUp('Digit2', 2275)
  recorder.input('deleteContentBackward', 0, 1, 2400)
  recorder.pointerMove(10, 20, 1005)
  recorder.pointerMove(11, 21, 1010) // within the sampling interval
  recorder.pointerMove(40.6, 80.2, 1100)
  recorder.touch()
  recorder.navigationKey()
  expect(recorder.snapshot()).toEqual({
    keys: [
      { gap: 0, hold: 90 },
      { gap: 200, hold: 75 },
    ],
    pasted: false,
    pointer: [
      [5, 10, 20],
      [100, 41, 80],
    ],
    touches: 1,
    navigation_keys: 1,
  })

  recorder.input('insertFromPaste', 2, 3, 2500)
  expect(recorder.snapshot().pasted).toBe(true)
  // Selecting the pasted text and typing over it is typing: the first
  // character replaces everything.
  recorder.keyDown('Digit4', 2520)
  recorder.input('insertText', 1, 1, 2521)
  recorder.keyUp('Digit4', 2600)
  recorder.keyDown('Digit2', 2700)
  recorder.input('insertText', 1, 2, 2701)
  recorder.keyUp('Digit2', 2760)
  expect(recorder.snapshot()).toMatchObject({
    keys: [
      { gap: 0, hold: 80 },
      { gap: 180, hold: 60 },
    ],
    pasted: false,
  })
  // Several characters in one ordinary input, or text the browser filled
  // in, were not typed.
  recorder.input('insertText', 2, 4, 2800)
  expect(recorder.snapshot().pasted).toBe(true)
  recorder.input('deleteContentBackward', 0, 0, 2810)
  recorder.input('insertReplacementText', 2, 2, 2820)
  expect(recorder.snapshot().pasted).toBe(true)
  // A phone keyboard that composes its input types as well.
  recorder.input('deleteContentBackward', 0, 0, 2830)
  recorder.input('insertCompositionText', 1, 1, 2900)
  recorder.input('insertCompositionText', 2, 2, 2950) // the editor rewrote its text
  recorder.input('insertFromComposition', 1, 2, 3000)
  expect(recorder.snapshot()).toMatchObject({
    keys: [
      { gap: 0, hold: 0 },
      { gap: 100, hold: 0 },
    ],
    pasted: false,
  })
  recorder.input('insertFromPaste', 2, 3, 3100)
  // Clearing the field starts the answer again; the pointer path stays.
  recorder.input('deleteContentBackward', 0, 0, 2600)
  expect(recorder.snapshot()).toMatchObject({ keys: [], pasted: false })
  expect(recorder.snapshot().pointer).toHaveLength(2)

  for (let index = 0; index < 400; index++) {
    recorder.pointerMove(index, index, 2000 + index * 50)
    recorder.input('insertText', 1, index + 1, 3000 + index * 120)
  }
  expect(recorder.snapshot().pointer).toHaveLength(300)
  expect(recorder.snapshot().keys).toHaveLength(64)
})

it('sends the answer with how it was typed and asks a new question after a rejection', async () => {
  const user = userEvent.setup()
  const get = mockChallenges()
  const post = vi.spyOn(api, 'post').mockResolvedValue({
    data: {
      success: false,
      code: 'signup_verification_failed',
      message: 'Verification failed. Answer the new question and try again.',
    },
  })
  await renderAuthPage(SignUp)
  const answer = await screen.findByLabelText('Verification: what is 12 + 30?')
  expect(get).toHaveBeenCalledWith(
    '/api/user/register/challenge',
    expect.anything()
  )

  // Without an answer nothing is sent.
  await fillAccount(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(
    await screen.findByText('Please answer the verification question')
  ).toBeVisible()
  expect(post).not.toHaveBeenCalled()

  await user.type(answer, '42')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() => expect(post).toHaveBeenCalledOnce(), { timeout: 4000 })
  const payload = post.mock.calls[0][1] as Record<string, unknown>
  expect(payload).toMatchObject({
    username: 'newuser',
    challenge_token: 'token-1',
    challenge_answer: '42',
    behavior: { pasted: false },
  })
  expect((payload.behavior as { keys: unknown[] }).keys).toHaveLength(2)
  expect(JSON.stringify(payload.behavior)).not.toContain('Digit')

  // The used question is replaced and its answer cleared.
  const next = await screen.findByLabelText('Verification: what is 6 × 7?')
  expect(next).toHaveValue('')
  expect(
    await screen.findByText(
      'Verification failed. Answer the new question and try again.'
    )
  ).toBeVisible()
})

it('asks the question before a verification email is sent, and not again to create the account', async () => {
  const user = userEvent.setup()
  mockChallenges()
  const replies = [
    {
      success: false,
      code: 'signup_verification_failed',
      message: 'Verification failed. Answer the new question and try again.',
    },
    { success: true },
    { success: false, message: 'Username already exists or has been deleted' },
  ]
  const post = vi
    .spyOn(api, 'post')
    .mockImplementation(async () => ({ data: replies.shift() }))
  await renderAuthPage(SignUp, '/', true)
  await screen.findByLabelText('Verification: what is 12 + 30?')
  const send = screen.getByRole('button', { name: 'Send code' })
  const email = screen.getByRole('textbox', { name: /email/i })

  // An address that cannot be used and a missing answer send nothing.
  await user.type(email, 'user@')
  await user.click(send)
  expect(
    await screen.findByText('Please enter a valid email address')
  ).toBeVisible()
  await user.type(email, 'example.org')
  await user.click(send)
  await waitFor(() =>
    expect(
      screen.getByText('Please answer the verification question')
    ).toBeVisible()
  )
  expect(post).not.toHaveBeenCalled()

  await user.type(screen.getByLabelText('Verification: what is 12 + 30?'), '41')
  await user.click(send)
  const second = await screen.findByLabelText(
    'Verification: what is 6 × 7?',
    {},
    { timeout: 4000 }
  )
  expect(second).toHaveValue('')
  expect(send).toBeEnabled()

  // Enter in the answer sends the code instead of the form.
  await user.type(second, '42{Enter}')
  expect(
    await screen.findByRole('button', { name: /Resend/ }, { timeout: 4000 })
  ).toBeDisabled()
  expect(post).toHaveBeenCalledTimes(2)
  expect(post.mock.calls[1]).toMatchObject([
    '/api/verification',
    {
      email: 'user@example.org',
      challenge_token: 'token-2',
      challenge_answer: '42',
      behavior: { pasted: false },
    },
    { headers: {} },
  ])
  expect(screen.queryByText(/Verification: what is/)).toBeNull()

  await fillAccount(user)
  await user.type(screen.getByPlaceholderText('Verification code'), 'abc123')
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() => expect(post).toHaveBeenCalledTimes(3))
  expect(post.mock.calls[2][0]).toBe('/api/user/register')
  expect(post.mock.calls[2][1]).toMatchObject({ verification_code: 'abc123' })
  expect(post.mock.calls[2][1]).not.toHaveProperty('challenge_token')
}, 20000)

it('brings up a new question when another code is asked for', async () => {
  const user = userEvent.setup()
  mockChallenges()
  // The countdown between two codes, run fast.
  const setInterval = window.setInterval.bind(window)
  vi.spyOn(window, 'setInterval').mockImplementation(((
    run: () => void,
    delay?: number
  ) => setInterval(run, delay === 1000 ? 20 : delay)) as never)
  const post = vi
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { success: true } })
  await renderAuthPage(SignUp, '/', true)
  await user.type(
    screen.getByRole('textbox', { name: /email/i }),
    'user@example.org'
  )
  await user.type(
    await screen.findByLabelText('Verification: what is 12 + 30?'),
    '42{Enter}'
  )
  await screen.findByRole('button', { name: /Resend/ }, { timeout: 4000 })
  const again = await screen.findByRole(
    'button',
    { name: 'Send code' },
    { timeout: 4000 }
  )
  await user.click(again)
  expect(
    await screen.findByLabelText('Verification: what is 6 × 7?')
  ).toHaveFocus()
  expect(post).toHaveBeenCalledOnce()
}, 15000)

it('stops sign-up with a countdown while the address is cooling down', async () => {
  vi.spyOn(api, 'get').mockResolvedValue({
    data: {
      success: false,
      code: 'auth_cooldown',
      cooldown_seconds: 10800,
      message: 'Too many failed attempts. Try again in 180 minutes.',
    },
  })
  await renderAuthPage(SignUp)
  expect(
    await screen.findByText(
      'Too many failed sign-up attempts from your network.'
    )
  ).toBeVisible()
  expect(screen.getByText(/Try again in (3:00:00|2:59:5\d)/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled()
  expect(screen.queryByText(/could not be loaded/)).toBeNull()
})

it('asks for a question when the cooldown ends', async () => {
  let cooling = true
  const get = vi.spyOn(api, 'get').mockImplementation(async () =>
    cooling
      ? {
          data: {
            success: false,
            code: 'auth_cooldown',
            cooldown_seconds: 1,
            message: 'Too many failed attempts. Try again in 1 minutes.',
          },
        }
      : {
          data: {
            success: true,
            data: {
              enabled: true,
              behavior: true,
              token: 'token-after',
              question: '9 − 4',
              expires_in: 600,
            },
          },
        }
  )
  await renderAuthPage(SignUp)
  expect(await screen.findByText(/Try again in 0:0[01]/)).toBeVisible()
  cooling = false
  expect(
    await screen.findByLabelText(
      'Verification: what is 9 − 4?',
      {},
      { timeout: 4000 }
    )
  ).toBeVisible()
  expect(get).toHaveBeenCalledTimes(2)
  expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled()
})

it('replaces a question that ran out instead of sending it', async () => {
  const user = userEvent.setup()
  mockChallenges()
  const post = vi
    .spyOn(api, 'post')
    .mockResolvedValue({ data: { success: true } })
  await renderAuthPage(SignUp)
  const answer = await screen.findByLabelText('Verification: what is 12 + 30?')
  await fillAccount(user)
  await user.type(answer, '42')

  // The computer slept past the ten minutes the question lasts.
  const loaded = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(loaded + 11 * 60 * 1000)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(
    await screen.findByText(
      'The verification question has expired. Please answer the new one.'
    )
  ).toBeVisible()
  expect(post).not.toHaveBeenCalled()
  expect(
    await screen.findByLabelText('Verification: what is 6 × 7?')
  ).toHaveValue('')
})

it('hides the previous question when a new one cannot be loaded', async () => {
  const user = userEvent.setup()
  let online = true
  let issued = 0
  vi.spyOn(api, 'get').mockImplementation(async () => {
    if (!online) throw new Error('Network Error')
    issued += 1
    return {
      data: {
        success: true,
        data: {
          enabled: true,
          behavior: true,
          token: `token-${issued}`,
          question: issued === 1 ? '12 + 30' : '6 × 7',
          expires_in: 600,
        },
      },
    }
  })
  const post = vi.spyOn(api, 'post')
  await renderAuthPage(SignUp)
  await screen.findByLabelText('Verification: what is 12 + 30?')
  online = false
  await user.click(screen.getByRole('button', { name: 'Get a new question' }))
  expect(
    await screen.findByText(
      'The verification question could not be loaded.',
      {},
      { timeout: 8000 }
    )
  ).toBeVisible()
  // The used question is gone, and nothing is sent without one.
  expect(screen.queryByText(/Verification: what is/)).toBeNull()
  await fillAccount(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(post).not.toHaveBeenCalled()

  online = true
  await user.click(screen.getByRole('button', { name: 'Retry' }))
  expect(
    await screen.findByLabelText('Verification: what is 6 × 7?')
  ).toBeVisible()
}, 15000)

it('signs a new account in and opens the page it came for', async () => {
  const user = userEvent.setup()
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: { enabled: false } },
  })
  const post = vi.spyOn(api, 'post').mockImplementation(async (url) => ({
    data: url.startsWith('/api/user/login')
      ? {
          success: true,
          data: {
            access_token: 'signed-in',
            token_type: 'Bearer',
            access_expires_at: 9999999999,
            user: { id: 7, username: 'newuser', role: 1 },
            session: {
              sid: 'new-session',
              current: true,
              login_method: 'password',
              ip: '',
              user_agent: '',
              created_at: 1,
              last_active_at: 1,
              expires_at: 9999999999,
            },
          },
        }
      : { success: true },
  }))
  const router = await renderAuthPage(
    SignUp,
    '/?redirect=%2Fsubscription%3Fplan%3D2%26period%3Dyear'
  )
  await fillAccount(user)
  expect(screen.queryByText(/Verification: what is/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2))
  expect(post.mock.calls[0][0]).toBe('/api/user/register')
  expect(post.mock.calls[0][1]).not.toHaveProperty('challenge_token')
  expect(post.mock.calls[1][1]).toMatchObject({ username: 'newuser' })
  await waitFor(() =>
    expect(router.state.location.href).toBe('/subscription?plan=2&period=year')
  )
})

it('asks a new account to sign in when the automatic sign-in is refused', async () => {
  const user = userEvent.setup()
  vi.spyOn(api, 'get').mockResolvedValue({
    data: { success: true, data: { enabled: false } },
  })
  vi.spyOn(api, 'post').mockImplementation(async (url) => ({
    data: { success: !url.startsWith('/api/user/login') },
  }))
  const router = await renderAuthPage(SignUp)
  await fillAccount(user)
  await user.click(screen.getByRole('button', { name: 'Create account' }))
  expect(
    await screen.findByText('Account created! Please sign in')
  ).toBeVisible()
  await waitFor(() => expect(router.state.location.pathname).toBe('/sign-in'))
})

it('shows the sign-in countdown and blocks the button after the tenth failure', async () => {
  const user = userEvent.setup()
  vi.spyOn(api, 'post').mockResolvedValue({
    data: {
      success: false,
      code: 'auth_cooldown',
      cooldown_seconds: 900,
      message: 'Too many failed attempts. Try again in 15 minutes.',
    },
  })
  await renderAuthPage(() => <UserAuthForm />)
  await user.type(
    screen.getByRole('textbox', { name: 'Username or Email' }),
    'someone'
  )
  await user.type(screen.getByLabelText('Password'), 'wrong-password')
  await user.click(screen.getByRole('button', { name: 'Sign in' }))
  expect(
    await screen.findByText(
      'Too many failed sign-in attempts from your network.'
    )
  ).toBeVisible()
  expect(screen.getByText(/Try again in (15:00|14:5\d)/)).toBeVisible()
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled()
})
