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
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import type { z } from 'zod'

import { Dialog } from '@/components/dialog'
import { PasswordInput } from '@/components/password-input'
import {
  PasswordConfirmationStatus,
  PasswordStrength,
} from '@/components/password-strength'
import { Turnstile } from '@/components/turnstile'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { login, register, wechatLoginByCode } from '@/features/auth/api'
import { AuthCooldownNotice } from '@/features/auth/components/auth-cooldown-notice'
import { LegalConsent } from '@/features/auth/components/legal-consent'
import { OAuthProviders } from '@/features/auth/components/oauth-providers'
import { SignupChallengeField } from '@/features/auth/components/signup-challenge-field'
import { registerFormSchema } from '@/features/auth/constants'
import { useAuthCooldown } from '@/features/auth/hooks/use-auth-cooldown'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import { useEmailVerification } from '@/features/auth/hooks/use-email-verification'
import { useSignupChallenge } from '@/features/auth/hooks/use-signup-challenge'
import { useTurnstile } from '@/features/auth/hooks/use-turnstile'
import { readAuthCooldownSeconds } from '@/features/auth/lib/auth-cooldown'
import {
  getAffiliateCode,
  saveAffiliateCode,
} from '@/features/auth/lib/storage'
import { HolidayPile } from '@/features/holiday'
import { useStatus } from '@/hooks/use-status'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import { cn } from '@/lib/utils'

type SignUpFormProps = React.HTMLAttributes<HTMLFormElement> & {
  /** Page to open once the new account is signed in. */
  redirectTo?: string
}

/** How long to wait for a second human check before asking to sign in. */
const AUTO_LOGIN_TIMEOUT_MS = 15_000

export function SignUpForm({
  className,
  redirectTo,
  ...props
}: SignUpFormProps) {
  const { t } = useTranslation()
  const [isLoading, setIsLoading] = useState(false)
  const [verificationCode, setVerificationCode] = useState('')
  const [agreedToLegal, setAgreedToLegal] = useState(false)
  const [wechatCode, setWeChatCode] = useState('')
  const [isWeChatDialogOpen, setIsWeChatDialogOpen] = useState(false)
  const [isWeChatSubmitting, setIsWeChatSubmitting] = useState(false)
  const legalConsentErrorMessage = t('Please agree to the legal terms first')

  const { status } = useStatus()
  const {
    isTurnstileEnabled,
    turnstileReady,
    turnstileWidgetKey,
    turnstileProps,
    consumeTurnstileToken,
  } = useTurnstile()
  const { redirectToLogin, handleLoginResult } = useAuthRedirect()
  // Kept in memory only, between creating the account and signing it in.
  const [newAccount, setNewAccount] = useState<{
    username: string
    password: string
  } | null>(null)
  const isSigningIn = useRef(false)
  const {
    isSending: isSendingCode,
    secondsLeft,
    isActive,
    sendCode,
  } = useEmailVerification(consumeTurnstileToken)

  const form = useForm<z.infer<typeof registerFormSchema>>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      username: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  })
  const passwordValue = useWatch({ control: form.control, name: 'password' })
  const confirmationValue = useWatch({
    control: form.control,
    name: 'confirmPassword',
  })

  const emailValue = form.watch('email')
  const registrationEnabled =
    status?.register_enabled ?? status?.data?.register_enabled ?? true
  const passwordRegisterEnabled =
    status?.password_register_enabled ??
    status?.data?.password_register_enabled ??
    true
  const emailVerificationRequired =
    status?.email_verification ?? status?.data?.email_verification ?? false
  const hasUserAgreement = Boolean(status?.user_agreement_enabled)
  const hasPrivacyPolicy = Boolean(status?.privacy_policy_enabled)
  const requiresLegalConsent = hasUserAgreement || hasPrivacyPolicy
  const oauthRegisterEnabled =
    status?.oauth_register_enabled ??
    status?.data?.oauth_register_enabled ??
    true
  const hasWeChatLogin = Boolean(status?.wechat_login)
  const challenge = useSignupChallenge(
    Boolean(registrationEnabled && passwordRegisterEnabled)
  )
  const { remaining: cooldownRemaining, start: startCooldown } =
    useAuthCooldown()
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
      refreshChallenge()
    }
  }, [cooldownRemaining, refreshChallenge])

  const wechatQrCodeUrl = useMemo(() => {
    return (
      status?.wechat_qrcode ||
      status?.wechat_qr_code ||
      status?.wechat_qrcode_image_url ||
      status?.wechat_qr_code_image_url ||
      status?.wechat_account_qrcode_image_url ||
      status?.WeChatAccountQRCodeImageURL ||
      status?.data?.wechat_qrcode ||
      status?.data?.WeChatAccountQRCodeImageURL ||
      ''
    )
  }, [status])

  useEffect(() => {
    if (requiresLegalConsent) {
      setAgreedToLegal(false)
    } else {
      setAgreedToLegal(true)
    }
  }, [requiresLegalConsent])

  useEffect(() => {
    const aff = new URLSearchParams(window.location.search).get('aff')?.trim()
    if (aff) {
      saveAffiliateCode(aff)
    }
  }, [])

  const passwordLoginEnabled =
    status?.password_login_enabled ??
    status?.data?.password_login_enabled ??
    true
  const passwordLoginEncryptionEnabled =
    status?.password_login_encryption_enabled ??
    status?.data?.password_login_encryption_enabled ??
    false

  function finishWithoutLogin() {
    toast.success(t('Account created! Please sign in'))
    redirectToLogin(redirectTo)
  }

  async function signInNewAccount(account: {
    username: string
    password: string
  }) {
    const turnstileToken = consumeTurnstileToken()
    if (turnstileToken === null) return
    isSigningIn.current = true
    try {
      const res = await login({
        ...account,
        turnstile: turnstileToken,
        passwordEncryptionEnabled: passwordLoginEncryptionEnabled,
      })
      if (!res.success) {
        finishWithoutLogin()
        return
      }
      form.reset()
      await handleLoginResult(res.data, redirectTo)
    } catch {
      // The account exists; signing in by hand shows what is wrong.
      finishWithoutLogin()
    }
  }

  // Signing in needs a human check of its own when Turnstile is on, so it waits
  // for the widget to issue the next token.
  useEffect(() => {
    if (!newAccount || !turnstileReady || isSigningIn.current) return
    void signInNewAccount(newAccount)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newAccount, turnstileReady])

  useEffect(() => {
    if (!newAccount) return
    const timeout = window.setTimeout(() => {
      if (!isSigningIn.current) finishWithoutLogin()
    }, AUTO_LOGIN_TIMEOUT_MS)
    return () => window.clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newAccount])

  async function onSubmit(data: z.infer<typeof registerFormSchema>) {
    if (
      !registrationEnabled ||
      !passwordRegisterEnabled ||
      isSendingCode ||
      isLoading ||
      newAccount
    ) {
      return
    }
    if (requiresLegalConsent && !agreedToLegal) {
      toast.error(legalConsentErrorMessage)
      return
    }

    // Validate email verification if required
    if (emailVerificationRequired) {
      if (!data.email) {
        toast.error(t('Please enter your email'))
        return
      }
      if (!verificationCode) {
        toast.error(t('Please enter the verification code'))
        return
      }
    }

    if (challenge.failed) {
      // The server may require the question, so it is loaded before sending.
      toast.error(t('The verification question could not be loaded.'))
      challenge.refresh()
      return
    }
    if (challenge.required && !challenge.answer.trim()) {
      toast.error(t('Please answer the verification question'))
      return
    }
    if (challenge.required && challenge.expired()) {
      // Sending it would only count as a failed attempt.
      toast.error(
        t('The verification question has expired. Please answer the new one.')
      )
      challenge.refresh()
      return
    }

    const turnstileToken = consumeTurnstileToken()
    if (turnstileToken === null) return

    setIsLoading(true)
    let created = false
    try {
      const res = await register({
        username: data.username,
        password: data.password,
        email: data.email || undefined,
        verification_code: verificationCode || undefined,
        aff_code: getAffiliateCode(),
        turnstile: turnstileToken,
        ...(challenge.required ? await challenge.submission() : {}),
      })

      if (res?.success) {
        created = true
        if (passwordLoginEnabled) {
          setNewAccount({ username: data.username, password: data.password })
        } else {
          finishWithoutLogin()
        }
      } else if (readAuthCooldownSeconds(res) > 0) {
        startCooldown(readAuthCooldownSeconds(res))
      } else {
        handleServerError(createServerError(res, t('Failed to create account')))
      }
    } catch (error) {
      handleServerError(
        AuthOperationError.from(error, t('Failed to create account'))
      )
    } finally {
      setIsLoading(false)
      // The server uses a question up on every attempt.
      if (!created && challenge.required) challenge.refresh()
    }
  }

  const handleOpenWeChatDialog = () => {
    if (requiresLegalConsent && !agreedToLegal) {
      toast.error(legalConsentErrorMessage)
      return
    }

    setIsWeChatDialogOpen(true)
  }

  const handleWeChatDialogChange = (open: boolean) => {
    setIsWeChatDialogOpen(open)
    if (!open) {
      setWeChatCode('')
      setIsWeChatSubmitting(false)
    }
  }

  async function handleWeChatLogin() {
    if (!wechatCode.trim()) {
      toast.error(t('Please enter the verification code'))
      return
    }

    setIsWeChatSubmitting(true)
    try {
      const res = await wechatLoginByCode(wechatCode)
      if (res?.success) {
        handleWeChatDialogChange(false)
        if (await handleLoginResult(res.data, redirectTo)) {
          toast.success(t('Signed in via WeChat'))
        }
      } else {
        handleServerError(createServerError(res, t('Login failed')))
      }
    } catch (error: unknown) {
      handleServerError(
        new AuthOperationError(t('Login failed'), undefined, { cause: error })
      )
    } finally {
      setIsWeChatSubmitting(false)
    }
  }

  if (!registrationEnabled) {
    return (
      <Alert>
        <AlertDescription>
          {t('New user registration has been disabled by administrator')}
        </AlertDescription>
      </Alert>
    )
  }

  let verificationCodeAction: ReactNode = t('Send code')
  if (isActive) {
    verificationCodeAction = t('Resend ({{seconds}}s)', {
      seconds: secondsLeft,
    })
  } else if (isSendingCode) {
    verificationCodeAction = <Loader2 className='h-4 w-4 animate-spin' />
  }

  let passwordFields: ReactNode
  if (passwordRegisterEnabled) {
    passwordFields = (
      <>
        {/* Username Field */}
        <FormField
          control={form.control}
          name='username'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Username')}</FormLabel>
              <FormControl>
                <Input placeholder={t('Enter your username')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Password Field */}
        <FormField
          control={form.control}
          name='password'
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('Password')}</FormLabel>
              <FormControl describedBy='sign-up-password-strength'>
                <PasswordInput
                  placeholder={t('Enter password (8–128 characters)')}
                  autoComplete='new-password'
                  {...field}
                />
              </FormControl>
              <PasswordStrength
                id='sign-up-password-strength'
                value={passwordValue}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Confirm Password Field */}
        <FormField
          control={form.control}
          name='confirmPassword'
          render={({ field, fieldState }) => (
            <FormItem>
              <FormLabel>{t('Confirm password')}</FormLabel>
              <FormControl describedBy='sign-up-password-confirmation-status'>
                <PasswordInput
                  placeholder={t('Confirm password')}
                  autoComplete='new-password'
                  {...field}
                />
              </FormControl>
              <PasswordConfirmationStatus
                id='sign-up-password-confirmation-status'
                password={passwordValue}
                confirmation={confirmationValue}
                hasFieldError={!!fieldState.error}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Email Verification Section */}
        {emailVerificationRequired && (
          <>
            {/* Email Field */}
            <FormField
              control={form.control}
              name='email'
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t('Email (required for verification)')}
                  </FormLabel>
                  <FormControl>
                    <Input
                      placeholder={t('name@example.com')}
                      type='email'
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Verification Code Field */}
            <div className='flex items-end gap-2'>
              <div className='flex-1'>
                <Input
                  placeholder={t('Verification code')}
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                />
              </div>
              <Button
                variant='outline'
                type='button'
                disabled={
                  isLoading ||
                  isSendingCode ||
                  isActive ||
                  !emailValue ||
                  !turnstileReady
                }
                onClick={() => void sendCode(emailValue || '')}
              >
                {verificationCodeAction}
              </Button>
            </div>
          </>
        )}

        <SignupChallengeField challenge={challenge} disabled={isLoading} />
        {challenge.failed && cooldownRemaining === 0 && (
          <Alert variant='destructive'>
            <AlertDescription className='flex items-center justify-between gap-2'>
              {t('The verification question could not be loaded.')}
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={challenge.refresh}
              >
                {t('Retry')}
              </Button>
            </AlertDescription>
          </Alert>
        )}
        <AuthCooldownNotice flow='register' remaining={cooldownRemaining} />

        {/* Turnstile */}
        {isTurnstileEnabled && (
          <div className='mt-2'>
            <Turnstile key={turnstileWidgetKey} {...turnstileProps} />
          </div>
        )}
      </>
    )
  } else {
    passwordFields = (
      <Alert>
        <AlertDescription>
          {t(
            'Password registration has been disabled by administrator, please use third-party account verification'
          )}
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className={cn('grid gap-6', className)}
        {...props}
      >
        {passwordFields}
        <LegalConsent
          status={status}
          checked={agreedToLegal}
          onCheckedChange={setAgreedToLegal}
          className='mt-1'
        />

        {/* Submit Button */}
        {passwordRegisterEnabled && (
          <Button
            type='submit'
            size='lg'
            className='relative mt-2 w-full justify-center gap-2'
            disabled={
              isLoading ||
              newAccount !== null ||
              isSendingCode ||
              (requiresLegalConsent && !agreedToLegal) ||
              !turnstileReady ||
              cooldownRemaining > 0
            }
          >
            <HolidayPile kind='pill' />
            {(isLoading || newAccount !== null) && (
              <Loader2 className='size-4 animate-spin' />
            )}
            {newAccount ? t('Signing you in...') : t('Create account')}
          </Button>
        )}

        {oauthRegisterEnabled && (
          <OAuthProviders
            status={status}
            redirectTo={redirectTo}
            disabled={
              isLoading ||
              newAccount !== null ||
              (requiresLegalConsent && !agreedToLegal)
            }
            onWeChatLogin={hasWeChatLogin ? handleOpenWeChatDialog : undefined}
            isWeChatLoading={isWeChatSubmitting}
            className='pt-2'
          />
        )}
      </form>

      {hasWeChatLogin && (
        <Dialog
          open={isWeChatDialogOpen}
          onOpenChange={handleWeChatDialogChange}
          title={t('WeChat sign in')}
          description={t(
            'Scan the QR code to follow the official account and reply with “验证码” to receive your verification code.'
          )}
          contentClassName='max-w-sm'
          headerClassName='text-left'
          contentHeight='auto'
          bodyClassName='space-y-4'
          footer={
            <>
              <Button
                type='button'
                variant='outline'
                onClick={() => handleWeChatDialogChange(false)}
                disabled={isWeChatSubmitting}
              >
                {t('Cancel')}
              </Button>
              <Button
                type='button'
                onClick={handleWeChatLogin}
                disabled={
                  isWeChatSubmitting ||
                  !wechatCode.trim() ||
                  (requiresLegalConsent && !agreedToLegal)
                }
                className='gap-2'
              >
                {isWeChatSubmitting ? (
                  <Loader2 className='h-4 w-4 animate-spin' />
                ) : null}
                {t('Confirm')}
              </Button>
            </>
          }
        >
          {wechatQrCodeUrl ? (
            <div className='flex justify-center'>
              <img
                src={wechatQrCodeUrl}
                alt={t('WeChat login QR code')}
                className='h-40 w-40 rounded-md border object-contain'
              />
            </div>
          ) : (
            <p className='text-muted-foreground text-sm'>
              {t('QR code is not configured. Please contact support.')}
            </p>
          )}
          <div className='grid gap-2'>
            <Label htmlFor='wechat-code'>{t('Verification code')}</Label>
            <Input
              id='wechat-code'
              placeholder={t('Enter the verification code')}
              value={wechatCode}
              onChange={(event) => setWeChatCode(event.target.value)}
              autoComplete='one-time-code'
            />
          </div>
        </Dialog>
      )}
    </Form>
  )
}
