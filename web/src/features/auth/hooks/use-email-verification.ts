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
import { useState } from 'react'
import { toast } from 'sonner'

import { useCountdown } from '@/hooks/use-countdown'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'

import { sendEmailVerification } from '../api'
import { EMAIL_VERIFICATION_COUNTDOWN } from '../constants'
import { readEmailWaitSeconds } from '../lib/auth-cooldown'
import type { useHumanCheck } from './use-human-check'

/**
 * Hook for managing email verification code sending
 */
export function useEmailVerification(check: ReturnType<typeof useHumanCheck>) {
  const [isSending, setIsSending] = useState(false)
  const {
    secondsLeft,
    isActive,
    start: startCountdown,
  } = useCountdown({ initialSeconds: EMAIL_VERIFICATION_COUNTDOWN })

  /**
   * Send verification code to email. Returns "third_party" when the site
   * accepts only third-party accounts for now.
   */
  const sendCode = async (
    email: string
  ): Promise<'sent' | 'refused' | 'third_party'> => {
    const prove = check.prepare()
    if (!prove) return 'refused'

    setIsSending(true)
    let response: unknown
    try {
      const res = await sendEmailVerification(email, await prove())
      response = res
      if (res?.success) {
        startCountdown()
        toast.success(
          i18next.t(
            'If this email is available for registration, we will send a verification code.'
          )
        )
        return 'sent'
      }
      if (res?.code === 'email_third_party_required') return 'third_party'
      if (res?.code === 'auth_cooldown') return 'refused'
      const wait = readEmailWaitSeconds(res)
      if (wait > 0) startCountdown(wait)
      handleServerError(
        createServerError(res, i18next.t('Failed to send verification email'))
      )
      return 'refused'
    } catch (_error) {
      handleServerError(
        AuthOperationError.from(
          _error,
          i18next.t('Failed to send verification email')
        )
      )
      return 'refused'
    } finally {
      setIsSending(false)
      check.settle(response)
    }
  }

  return {
    isSending,
    secondsLeft,
    isActive,
    sendCode,
  }
}
