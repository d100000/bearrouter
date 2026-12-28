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
import { useTranslation } from 'react-i18next'

import { Turnstile } from '@/components/turnstile'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import type { useHumanCheck } from '../hooks/use-human-check'
import { AuthCooldownNotice } from './auth-cooldown-notice'
import { SignupChallengeField } from './signup-challenge-field'

/** Shows the check of useHumanCheck: the Turnstile widget or the question. */
export function HumanCheck(props: {
  check: ReturnType<typeof useHumanCheck>
  disabled?: boolean
  /** The question was answered and no new request is planned. */
  hideQuestion?: boolean
  autoFocus?: boolean
  /** Runs on Enter in the answer instead of submitting the form. */
  onEnter?: () => void
  flow?: 'register' | 'check'
}) {
  const { t } = useTranslation()
  const { check } = props
  return (
    <>
      {!props.hideQuestion && (
        <SignupChallengeField
          challenge={check.challenge}
          disabled={props.disabled}
          autoFocus={props.autoFocus}
          onEnter={props.onEnter}
        />
      )}
      {!props.hideQuestion &&
        check.challenge.failed &&
        check.cooldownRemaining === 0 && (
          <Alert variant='destructive'>
            <AlertDescription className='flex items-center justify-between gap-2'>
              {t('The verification question could not be loaded.')}
              <Button
                type='button'
                variant='outline'
                size='sm'
                onClick={check.challenge.refresh}
              >
                {t('Retry')}
              </Button>
            </AlertDescription>
          </Alert>
        )}
      {check.unavailable && (
        <Alert variant='destructive'>
          <AlertDescription>
            {t(
              'The human check could not be loaded. Check your network, then reload the page.'
            )}
          </AlertDescription>
        </Alert>
      )}
      <AuthCooldownNotice
        flow={props.flow ?? 'check'}
        remaining={check.cooldownRemaining}
      />
      {check.isTurnstileEnabled && (
        <Turnstile key={check.turnstileWidgetKey} {...check.turnstileProps} />
      )}
    </>
  )
}
