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
import { Link, useLocation } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { PLAN_PERIOD_LABEL_KEYS, type PlanPeriod } from '@/features/plans'
import { useStatus } from '@/hooks/use-status'
import { formatBillingCurrencyFromUSD } from '@/lib/currency'
import { useAuthStore } from '@/stores/auth-store'

import { useDisplayLocale } from '../hooks/use-display-locale'
import type { PeriodOption } from '../lib/offer'

export function CheckoutStep(props: {
  number: number
  title: string
  children: ReactNode
}) {
  return (
    <section className='flex flex-col gap-3'>
      <h2 className='flex items-baseline gap-3 text-base font-semibold'>
        <span className='type-eyebrow text-primary tabular-nums'>
          0{props.number}
        </span>
        {props.title}
      </h2>
      {props.children}
    </section>
  )
}

/** Who pays. Visitors come back to this very purchase after signing in. */
export function AccountStep(props: { number: number }) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const user = useAuthStore((state) => state.auth.user)
  const redirect = useLocation({ select: (location) => location.href })
  const canSignUp =
    !status?.self_use_mode_enabled && status?.register_enabled !== false

  return (
    <CheckoutStep number={props.number} title={t('Account')}>
      {user ? (
        <p className='text-sm break-words'>
          {t('Signed in as {{name}}', {
            name: user.email || user.display_name || user.username,
          })}
        </p>
      ) : (
        <div className='flex flex-col gap-3'>
          <p className='text-sm'>
            {t('Your choice is kept while you sign in.')}
          </p>
          <div className='flex flex-wrap gap-3'>
            {canSignUp && (
              <Button
                className='flex-1'
                nativeButton={false}
                render={<Link to='/sign-up' search={{ redirect }} />}
              >
                {t('Create an account')}
              </Button>
            )}
            <Button
              className='flex-1'
              variant={canSignUp ? 'outline' : 'default'}
              nativeButton={false}
              render={<Link to='/sign-in' search={{ redirect }} />}
            >
              {t('Sign in')}
            </Button>
          </div>
        </div>
      )}
    </CheckoutStep>
  )
}

/** The billing periods as tiles with their price and what they save. */
export function PeriodPicker(props: {
  options: PeriodOption[]
  value: PlanPeriod
  onChange: (period: PlanPeriod) => void
  disabled?: boolean
}) {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()

  return (
    <RadioGroup
      value={props.value}
      onValueChange={(value) => props.onChange(value as PlanPeriod)}
      disabled={props.disabled}
      aria-label={t('Billing period')}
      className='flex flex-wrap gap-3'
    >
      {props.options.map((option) => (
        <Label
          key={option.period}
          className='border-line-strong has-data-checked:border-primary has-data-checked:ring-primary has-data-checked:bg-primary/15 has-focus-visible:ring-ring relative flex min-w-fit flex-1 basis-0 flex-col items-start gap-1.5 rounded-md border p-3 text-sm has-focus-visible:ring-2 has-data-checked:ring-1'
        >
          <RadioGroupItem
            value={option.period}
            className='absolute opacity-0'
          />
          <span className='font-semibold'>
            {t(PLAN_PERIOD_LABEL_KEYS[option.period])}
          </span>{' '}
          {option.price !== null && (
            <span className='text-lg font-normal tabular-nums'>
              {formatBillingCurrencyFromUSD(option.price, { locale })}
            </span>
          )}{' '}
          {option.savingPercent > 0 && (
            <span className='text-warning text-xs tabular-nums'>
              {t('Save {{percent}}%', { percent: option.savingPercent })}
            </span>
          )}
        </Label>
      ))}
    </RadioGroup>
  )
}
