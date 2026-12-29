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
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { BearOrbit } from '@/components/bear-orbit'
import { EffectsSwitcher } from '@/components/effects-switcher'
import { LanguageSwitcher } from '@/components/language-switcher'
import { SiteLogo } from '@/components/site-logo'
import { Skeleton } from '@/components/ui/skeleton'
import {
  HolidayFall,
  HolidayGreeting,
  HolidayPile,
  HolidayProvider,
} from '@/features/holiday'
import { useSystemConfig } from '@/hooks/use-system-config'

/** A narrow column; a wide screen shows the bear and the slogan beside it, a
 * narrow one a small bear above. */
export function AuthLayout(props: { children: ReactNode }) {
  const { t } = useTranslation()
  const { systemName, logo, loading } = useSystemConfig()

  return (
    <HolidayProvider area='auth'>
      <div className='public-page relative isolate flex min-h-svh flex-col overflow-hidden'>
        <HolidayFall className='absolute inset-0 -z-5 size-full' />
        <header className='relative flex h-(--public-header-height) items-center justify-between gap-4 px-4 md:px-9'>
          {loading ? (
            <Skeleton className='h-7 w-36' />
          ) : (
            <Link
              to='/'
              className='flex min-h-11 min-w-0 items-center gap-2.5 text-lg'
            >
              <SiteLogo
                src={logo}
                alt=''
                className='size-7 shrink-0 rounded-xs object-cover'
              />
              <span className='flex min-w-0 flex-col'>
                <span className='truncate'>{systemName}</span>
                <HolidayGreeting className='-mt-0.5' />
              </span>
            </Link>
          )}
          <div className='flex shrink-0 items-center gap-2'>
            <EffectsSwitcher holidayOnly />
            <LanguageSwitcher />
          </div>
        </header>
        <div className='mx-auto grid w-full max-w-7xl flex-1 items-center lg:grid-cols-[28.25rem_1fr] lg:gap-9 lg:px-9'>
          <main className='relative mx-auto flex w-full max-w-[28.25rem] flex-col justify-center gap-9 px-4 pt-3 pb-12 lg:pt-12'>
            <BearOrbit className='-mx-4 -mb-3 h-36 lg:hidden' />
            {props.children}
          </main>
          <div className='hidden min-w-0 flex-col items-center pb-(--public-header-height) lg:flex'>
            <BearOrbit className='h-120 w-full' />
            <p className='type-heading-xs text-center'>
              {t('Stronger models.')}{' '}
              <span className='slogan-accent'>{t('Smaller bills.')}</span>
            </p>
          </div>
        </div>
      </div>
    </HolidayProvider>
  )
}

/** Page title of the auth pages with the line or lines below it. */
export function AuthHeading(props: { title: string; children?: ReactNode }) {
  return (
    <div className='flex flex-col gap-3'>
      <h1 className='type-heading-sm relative'>
        <HolidayPile kind='text' />
        {props.title}
      </h1>
      {props.children && (
        <div className='text-muted-foreground flex flex-col gap-1.5 text-sm'>
          {props.children}
        </div>
      )}
    </div>
  )
}

/** The look of a link inside a sentence on the auth pages. */
export const authLinkClassName =
  'text-warning underline-offset-4 hover:underline'
