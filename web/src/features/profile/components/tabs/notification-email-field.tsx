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
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { HumanCheck } from '@/features/auth/components/human-check'
import { forgotPasswordFormSchema } from '@/features/auth/constants'
import { useHumanCheck } from '@/features/auth/hooks/use-human-check'
import { readEmailWaitSeconds } from '@/features/auth/lib/auth-cooldown'
import { useCountdown } from '@/hooks/use-countdown'
import { handleServerError } from '@/lib/handle-server-error'

import { confirmNotificationEmail, startNotificationEmail } from '../../api'

/**
 * The address for notices. One that is not the account email has to be
 * confirmed with a code before it can be saved.
 */
export function NotificationEmailField(props: {
  value: string
  onChange: (value: string) => void
  accountEmail?: string
  /** The address on file, which may predate the confirmation. */
  savedEmail?: string
  confirmedEmail?: string
  onConfirmed: (email: string) => void
}) {
  const { t } = useTranslation()
  const address = props.value.trim().toLowerCase()
  const confirmed = address !== '' && address === props.confirmedEmail
  const needsCode =
    address !== '' &&
    !confirmed &&
    address !== props.accountEmail?.trim().toLowerCase()
  const check = useHumanCheck('notification_email', needsCode)
  const { secondsLeft, isActive, start } = useCountdown({ initialSeconds: 60 })
  const [sent, setSent] = useState<{ email: string; token: string } | null>(
    null
  )
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const awaitsCode = sent !== null && sent.email === address

  const sendCode = async () => {
    if (busy || isActive) return
    const valid = forgotPasswordFormSchema.shape.email.safeParse(address)
    if (!valid.success) {
      toast.error(t(valid.error.issues[0].message))
      return
    }
    const prove = check.prepare()
    if (!prove) return
    setBusy(true)
    let response: unknown
    try {
      const res = await startNotificationEmail(address, await prove())
      response = res
      if (res.success && res.data) {
        setSent({ email: address, token: res.data.flow_token })
        setCode('')
        start()
        toast.success(t('Verification code sent! Please check your email.'))
      } else if (res.code !== 'auth_cooldown') {
        const wait = readEmailWaitSeconds(res)
        if (wait > 0) start(wait)
        handleServerError(res, t('Failed to send verification email'))
      }
    } catch (error) {
      handleServerError(error, t('Failed to send verification email'))
    } finally {
      setBusy(false)
      check.settle(response)
    }
  }

  const confirm = async () => {
    if (!sent || busy || !code.trim()) return
    setBusy(true)
    try {
      const res = await confirmNotificationEmail(sent.token, code.trim())
      if (res.success && res.data) {
        setSent(null)
        props.onConfirmed(res.data.email)
        toast.success(t('Address confirmed. Save the settings to use it.'))
      } else {
        if (res.code === 'email_code_locked') setSent(null)
        handleServerError(res, t('Verification failed'))
      }
    } catch (error) {
      handleServerError(error, t('Verification failed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className='space-y-2.5'>
      <div className='space-y-1.5'>
        <Label htmlFor='notifyEmail'>{t('Notification Email')}</Label>
        <Input
          id='notifyEmail'
          type='email'
          className='h-9'
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
          placeholder={t('Leave empty to use account email')}
          aria-describedby='notifyEmailHint'
        />
        <p id='notifyEmailHint' className='text-muted-foreground text-xs'>
          {confirmed && t('This address is confirmed.')}
          {needsCode &&
            (address === props.savedEmail?.trim().toLowerCase()
              ? t(
                  'This address is not confirmed yet. Until you confirm it, notices go to your account email.'
                )
              : t('Confirm this address with a code before you save it.'))}
        </p>
      </div>
      {needsCode && (
        <>
          {!isActive && (
            <HumanCheck
              check={check}
              disabled={busy}
              onEnter={() => void sendCode()}
            />
          )}
          <div className='flex flex-wrap items-center gap-2'>
            {awaitsCode && (
              <>
                <Input
                  className='h-9 w-40'
                  inputMode='numeric'
                  autoComplete='one-time-code'
                  maxLength={6}
                  aria-label={t('Verification code')}
                  placeholder={t('Verification code')}
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      void confirm()
                    }
                  }}
                />
                <Button
                  type='button'
                  variant='outline'
                  disabled={busy || !code.trim()}
                  onClick={() => void confirm()}
                >
                  {t('Confirm')}
                </Button>
              </>
            )}
            <Button
              type='button'
              variant='outline'
              disabled={busy || isActive || !check.ready}
              onClick={() => void sendCode()}
            >
              {busy && <Loader2 className='size-4 animate-spin' />}
              {isActive
                ? t('Resend ({{seconds}}s)', { seconds: secondsLeft })
                : t('Send code')}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
