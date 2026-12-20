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
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'

import { getSignupChallenge } from '../api'
import { readAuthCooldownSeconds } from '../lib/auth-cooldown'
import {
  createSignupBehaviorRecorder,
  type SignupBehavior,
} from '../lib/signup-behavior'

/** The server rejects an answer that arrives sooner than this after the question. */
const MIN_ANSWER_TIME_MS = 2200
/** A question this close to its end is not sent any more. */
const EXPIRY_MARGIN_MS = 10_000

/**
 * The arithmetic question of the sign-up form and the record of how it was
 * answered. The server decides whether the question is required.
 */
export function useSignupChallenge(active: boolean) {
  const [answer, setAnswer] = useState('')
  const [recorder] = useState(() =>
    createSignupBehaviorRecorder(performance.now())
  )
  const receivedAt = useRef(0)
  // The wall clock keeps running while the computer sleeps.
  const receivedOn = useRef(0)

  const query = useQuery({
    queryKey: ['signup-challenge'],
    queryFn: async () => {
      const response = await getSignupChallenge()
      receivedAt.current = performance.now()
      receivedOn.current = Date.now()
      return response
    },
    enabled: active,
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // A question left open is replaced shortly before it expires, also
    // while the tab is in the background.
    refetchInterval: (current) => {
      const expiresIn = current.state.data?.data?.expires_in
      return expiresIn ? Math.max(30, expiresIn - 30) * 1000 : false
    },
    refetchIntervalInBackground: true,
  })
  // A refresh that failed leaves the previous question in the cache. The
  // server has used that one up or let it expire, so it is not shown again.
  const response = query.isSuccess ? query.data : undefined
  const challenge = response?.data
  const required = Boolean(response?.success && challenge?.enabled)
  const token = challenge?.token ?? ''
  const lifetime = (challenge?.expires_in ?? 0) * 1000

  // Each question gets its own answer.
  useEffect(() => {
    setAnswer('')
    recorder.resetAnswer()
  }, [token, recorder])

  useEffect(() => {
    if (!required) return
    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      recorder.pointerMove(event.clientX, event.clientY, performance.now())
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') recorder.touch()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') recorder.navigationKey()
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [required, recorder])

  const { refetch } = query
  const refresh = useCallback(() => {
    void refetch()
  }, [refetch])

  /** Whether the question is too old to be accepted, e.g. after the computer slept. */
  const expired = useCallback(
    () =>
      lifetime > 0 &&
      Date.now() - receivedOn.current > lifetime - EXPIRY_MARGIN_MS,
    [lifetime]
  )

  /** The fields to send with the registration, once the answer is old enough. */
  const submission = useCallback(async () => {
    const wait = MIN_ANSWER_TIME_MS - (performance.now() - receivedAt.current)
    if (wait > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, wait))
    }
    const behavior: SignupBehavior | undefined = challenge?.behavior
      ? recorder.snapshot()
      : undefined
    return {
      challenge_token: token,
      challenge_answer: answer.trim(),
      behavior,
    }
  }, [answer, challenge?.behavior, recorder, token])

  return {
    required,
    question: challenge?.question ?? '',
    isLoading: query.isFetching,
    /** The question could not be loaded, so registration cannot be sent yet. */
    failed: active && !query.isFetching && !response?.success,
    cooldownSeconds: readAuthCooldownSeconds(response),
    answer,
    setAnswer,
    recorder,
    refresh,
    expired,
    submission,
  }
}
