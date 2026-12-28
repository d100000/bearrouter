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
import { HumanCheck } from '@/features/auth/components/human-check'
import { LegalConsent } from '@/features/auth/components/legal-consent'
import { OAuthProviders } from '@/features/auth/components/oauth-providers'
import {
  forgotPasswordFormSchema,
  registerFormSchema,
} from '@/features/auth/constants'
import { useAuthRedirect } from '@/features/auth/hooks/use-auth-redirect'
import { useEmailVerification } from '@/features/auth/hooks/use-email-verification'
import { useHumanCheck } from '@/features/auth/hooks/use-human-check'
import {
  getAffiliateCode,
  saveAffiliateCode,
} from '@/features/auth/lib/storage'
import type { ApiResponse } from '@/features/auth/types'
import { HolidayPile } from '@/features/holiday'
import { useStatus } from '@/hooks/use-status'
import { handleServerError } from '@/lib/handle-server-error'
import { AuthOperationError } from '@/lib/secure-verification'
import { createServerError } from '@/lib/server-error-message'
import type { TurnstileAction } from '@/lib/turnstile'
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
  const { redirectToLogin, handleLoginResult } = useAuthRedirect()
  // Kept in memory only, between creating the account and signing it in.
  const [newAccount, setNewAccount] = useState<{
    username: string
    password: string
  } | null>(null)
  const isSigningIn = useRef(false)
  // Once a code is on its way the question is put away. Asking for another
  // code brings the next one up.
  const [codeQuestion, setCodeQuestion] = useState<
    'first' | 'answered' | 'again'
  >('first')
  // The site accepts only third-party accounts for now.
  const [thirdPartyOnly, setThirdPartyOnly] = useState(false)
  const thirdPartyNotice = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (thirdPartyOnly) {
      thirdPartyNotice.current?.scrollIntoView?.({ block: 'center' })
    }
  }, [thirdPartyOnly])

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
  // One check per visitor: before the code is sent, or before the account is
  // created on a site that sends none. Signing in afterwards needs its own
  // Turnstile token.
  let checkAction: TurnstileAction = 'signup'
  if (newAccount) checkAction = 'login'
  else if (emailVerificationRequired) checkAction = 'signup_email'
  const check = useHumanCheck(
    checkAction,
    Boolean(registrationEnabled && passwordRegisterEnabled)
  )
  const { turnstileReady, consumeTurnstileToken } = check
  const {
    isSending: isSendingCode,
    secondsLeft,
    isActive,
    sendCode,
  } = useEmailVerification(check)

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

  const canSendCode =
    !isLoading &&
    newAccount === null &&
    !isSendingCode &&
    !isActive &&
    Boolean(emailValue) &&
    check.ready

  async function handleSendCode() {
    if (!canSendCode) return
    const email = forgotPasswordFormSchema.shape.email.safeParse(emailValue)
    if (!email.success) {
      form.setError('email', { message: email.error.issues[0].message })
      return
    }
    form.clearErrors('email')
    if (codeQuestion === 'answered' && check.asksQuestion) {
      setCodeQuestion('again')
      return
    }
    const result = await sendCode(email.data)
    if (result === 'sent') setCodeQuestion('answered')
    setThirdPartyOnly(result === 'third_party')
  }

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

    // With email verification the check came before the code.
    const prove = emailVerificationRequired ? async () => ({}) : check.prepare()
    if (!prove) return

    setIsLoading(true)
    let response: ApiResponse | undefined
    try {
      const res = await register({
        username: data.username,
        password: data.password,
        email: data.email || undefined,
        verification_code: verificationCode || undefined,
        aff_code: getAffiliateCode(),
        ...(await prove()),
      })
      response = res

      if (res?.success) {
        if (passwordLoginEnabled) {
          setNewAccount({ username: data.username, password: data.password })
        } else {
          finishWithoutLogin()
        }
      } else if (res?.code !== 'auth_cooldown') {
        handleServerError(createServerError(res, t('Failed to create account')))
      }
    } catch (error) {
      handleServerError(
        AuthOperationError.from(error, t('Failed to create account'))
      )
    } finally {
      setIsLoading(false)
      if (!response?.success) check.settle(response)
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

  const humanCheck = (
    <HumanCheck
      check={check}
      flow='register'
      disabled={isLoading || isSendingCode}
      hideQuestion={codeQuestion === 'answered'}
      autoFocus={codeQuestion === 'again'}
      onEnter={
        emailVerificationRequired ? () => void handleSendCode() : undefined
      }
    />
  )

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

            {/* Passed before the code is sent */}
            {humanCheck}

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
                disabled={!canSendCode}
                onClick={() => void handleSendCode()}
              >
                {verificationCodeAction}
              </Button>
            </div>
          </>
        )}

        {!emailVerificationRequired && humanCheck}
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
              (emailVerificationRequired
                ? check.cooldownRemaining > 0
                : !check.ready)
            }
          >
            <HolidayPile kind='pill' />
            {(isLoading || newAccount !== null) && (
              <Loader2 className='size-4 animate-spin' />
            )}
            {newAccount ? t('Signing you in...') : t('Create account')}
          </Button>
        )}

        {thirdPartyOnly && (
          <Alert ref={thirdPartyNotice}>
            <AlertDescription>
              {t(
                'Email sign-up is paused for now. Continue with a third-party account.'
              )}
            </AlertDescription>
          </Alert>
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
