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
import i18next from 'i18next'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'

import type { TurnstileAction } from '@/lib/turnstile'

import { readAuthCooldownSeconds } from '../lib/auth-cooldown'
import type { HumanProof } from '../types'
import { useAuthCooldown } from './use-auth-cooldown'
import { useSignupChallenge } from './use-signup-challenge'
import { useTurnstile } from './use-turnstile'

/**
 * The check that shows a visitor is a person: Turnstile where the site uses
 * it, otherwise the arithmetic question. The question also stands in for a
 * Turnstile that did not load. Show it with <HumanCheck>.
 */
export function useHumanCheck(action: TurnstileAction, active = true) {
  const turnstile = useTurnstile(action)
  const { remaining: cooldownRemaining, start: startCooldown } =
    useAuthCooldown()
  const usesQuestion =
    !turnstile.isTurnstileEnabled || turnstile.turnstileFailed
  const challenge = useSignupChallenge(active && usesQuestion)

  const challengeCooldown = challenge.cooldownSeconds
  useEffect(() => {
    if (challengeCooldown > 0) startCooldown(challengeCooldown)
  }, [challengeCooldown, startCooldown])
  // The server sends no question during a cooldown, so one is asked for
  // when the countdown reaches zero.
  const wasCoolingDown = useRef(false)
  const refreshChallenge = challenge.refresh
  useEffect(() => {
    if (cooldownRemaining > 0) {
      wasCoolingDown.current = true
    } else if (wasCoolingDown.current) {
      wasCoolingDown.current = false
      if (usesQuestion) refreshChallenge()
    }
  }, [cooldownRemaining, refreshChallenge, usesQuestion])

  /** Whether the question can be sent now; tells the visitor what is missing. */
  const isQuestionAnswered = () => {
    if (challenge.failed) {
      // The server may require the question, so it is loaded before sending.
      toast.error(i18next.t('The verification question could not be loaded.'))
      challenge.refresh()
      return false
    }
    if (!challenge.required) return true
    if (!challenge.answer.trim()) {
      toast.error(i18next.t('Please answer the verification question'))
      return false
    }
    if (challenge.expired()) {
      // Sending it would only count as a failed attempt.
      toast.error(
        i18next.t(
          'The verification question has expired. Please answer the new one.'
        )
      )
      challenge.refresh()
      return false
    }
    return true
  }

  /**
   * Takes the proof for one request. Returns null, after telling the visitor
   * what is missing, or a function that resolves once the proof may be sent.
   */
  const prepare = (): (() => Promise<HumanProof>) | null => {
    if (!usesQuestion) {
      const token = turnstile.consumeTurnstileToken()
      return token === null ? null : async () => ({ turnstile: token })
    }
    if (!isQuestionAnswered()) return null
    return async () => (challenge.required ? challenge.submission() : {})
  }

  /**
   * Call it with the response of every request that carried a proof: the
   * server uses a question up on each attempt. Returns true when the response
   * was a cooldown, which <HumanCheck> shows.
   */
  const settle = (response?: unknown) => {
    if (usesQuestion && challenge.required) challenge.refresh()
    const seconds = readAuthCooldownSeconds(response)
    if (seconds > 0) startCooldown(seconds)
    return seconds > 0
  }

  const questionReady =
    !turnstile.isTurnstileEnabled || challenge.required || challenge.failed
  return {
    ...turnstile,
    challenge,
    cooldownRemaining,
    /** The visitor has a question to answer before the next request. */
    asksQuestion: usesQuestion && (challenge.required || challenge.failed),
    /** Neither the widget nor a question is available. */
    unavailable:
      turnstile.turnstileFailed && !questionReady && !challenge.isLoading,
    /** Whether a request can be tried. */
    ready:
      cooldownRemaining === 0 &&
      (usesQuestion ? questionReady : turnstile.turnstileReady),
    prepare,
    settle,
  }
}
