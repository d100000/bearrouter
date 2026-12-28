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
import { RefreshCw } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import type { useSignupChallenge } from '../hooks/use-signup-challenge'

/**
 * The arithmetic question a visitor answers before a verification email is
 * sent, or before the account is created when the site sends none.
 */
export function SignupChallengeField(props: {
  challenge: ReturnType<typeof useSignupChallenge>
  disabled?: boolean
  autoFocus?: boolean
  /** Runs on Enter instead of submitting the form. */
  onEnter?: () => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const challenge = props.challenge
  if (!challenge.required) return null
  return (
    <div className='grid gap-2'>
      <Label htmlFor={id}>
        {t('Verification: what is {{question}}?', {
          question: challenge.question,
        })}
      </Label>
      <div className='flex items-center gap-2'>
        <Input
          id={id}
          className='flex-1'
          inputMode='numeric'
          autoComplete='off'
          maxLength={4}
          placeholder={t('Type the result')}
          aria-describedby={`${id}-hint`}
          disabled={props.disabled}
          autoFocus={props.autoFocus}
          value={challenge.answer}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && props.onEnter) {
              event.preventDefault()
              props.onEnter()
              return
            }
            challenge.recorder.keyDown(event.code || event.key, event.timeStamp)
          }}
          onKeyUp={(event) =>
            challenge.recorder.keyUp(event.code || event.key, event.timeStamp)
          }
          onChange={(event) => {
            const value = event.target.value.replaceAll(/[^\d-]/g, '')
            const native = event.nativeEvent as InputEvent
            challenge.recorder.input(
              native.inputType ?? '',
              native.data?.length ?? 0,
              value.length,
              native.timeStamp
            )
            challenge.setAnswer(value)
          }}
        />
        <Button
          type='button'
          variant='outline'
          size='icon'
          aria-label={t('Get a new question')}
          title={t('Get a new question')}
          disabled={props.disabled || challenge.isLoading}
          onClick={challenge.refresh}
        >
          <RefreshCw
            aria-hidden='true'
            className={challenge.isLoading ? 'animate-spin' : undefined}
          />
        </Button>
      </div>
      <p id={`${id}-hint`} className='text-muted-foreground text-xs'>
        {t('Type the answer by hand. Pasted answers are not accepted.')}
      </p>
    </div>
  )
}
