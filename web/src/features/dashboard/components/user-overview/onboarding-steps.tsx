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
import { Check } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import type { SubscriptionCheckout } from '@/features/my-subscription/hooks/use-subscription-checkout'
import type { SubscriptionOverview } from '@/features/my-subscription/types'
import { cn } from '@/lib/utils'

import {
  ONBOARDING_STEPS,
  type OnboardingFlags,
  type OnboardingStep,
} from '../../lib/overview-state'
import { KeyStep } from './key-step'
import { PlanStep } from './plan-step'
import { RequestStep } from './request-step'

const STEP_TITLE_KEYS: Record<OnboardingStep, string> = {
  key: 'Copy your API key and address',
  plan: 'Choose a plan',
  request: 'Make your first request',
}

type OnboardingStepsProps = {
  current: OnboardingStep
  overview: SubscriptionOverview
  checkout: SubscriptionCheckout
  setFlag: (flag: keyof OnboardingFlags) => void
}

/** Three steps for new users. A finished one opens the next. */
export function OnboardingSteps(props: OnboardingStepsProps) {
  const { t } = useTranslation()
  // A finished step can be opened again, for example to see the address.
  const [reopened, setReopened] = useState<OnboardingStep | null>(null)
  const open = reopened ?? props.current
  const currentIndex = ONBOARDING_STEPS.indexOf(props.current)
  const setFlag = (flag: keyof OnboardingFlags) => {
    setReopened(null)
    props.setFlag(flag)
  }

  const content: Record<OnboardingStep, ReactNode> = {
    key: <KeyStep onCopied={() => setFlag('keyCopied')} />,
    plan: (
      <PlanStep
        checkout={props.checkout}
        balance={props.overview.balance}
        onPayAsYouGo={() => setFlag('payAsYouGo')}
      />
    ),
    request: <RequestStep overview={props.overview} />,
  }

  return (
    <section className='flex flex-col gap-9' aria-labelledby='onboarding-title'>
      <h3 id='onboarding-title' className='type-heading-sm'>
        {t('Three steps to your first request')}
      </h3>
      <ol className='flex flex-col'>
        {ONBOARDING_STEPS.map((step, index) => {
          const isDone = index < currentIndex
          const isOpen = step === open
          const title = (
            <span
              className={cn(
                'type-heading-2xs flex items-center gap-3',
                isOpen ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              {t(STEP_TITLE_KEYS[step])}
              {isDone && (
                <Check
                  className='text-success size-5'
                  aria-label={t('Completed')}
                />
              )}
            </span>
          )
          return (
            <li
              key={step}
              aria-current={step === props.current ? 'step' : undefined}
              className='border-line grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 border-t py-6 sm:grid-cols-[4.5rem_minmax(0,1fr)] sm:gap-x-6 sm:py-9'
            >
              <span
                aria-hidden='true'
                className={cn(
                  'type-heading-2xs tabular-nums',
                  isOpen ? 'text-warning' : 'text-muted-foreground'
                )}
              >
                {`0${index + 1}`}
              </span>
              <div className='flex min-w-0 flex-col gap-6'>
                {isDone ? (
                  <button
                    type='button'
                    aria-expanded={isOpen}
                    onClick={() => setReopened(isOpen ? null : step)}
                    className='w-fit cursor-pointer text-start'
                  >
                    {title}
                  </button>
                ) : (
                  title
                )}
                {isOpen && content[step]}
              </div>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
