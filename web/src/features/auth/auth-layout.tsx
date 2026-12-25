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

import { LanguageSwitcher } from '@/components/language-switcher'
import { ParticleField } from '@/components/particle-field'
import { Skeleton } from '@/components/ui/skeleton'
import { HolidayFall, HolidayPile, HolidayProvider } from '@/features/holiday'
import { useSystemConfig } from '@/hooks/use-system-config'

/** A narrow centred column; a few particles in one corner are all the decoration. */
export function AuthLayout(props: { children: ReactNode }) {
  const { systemName, logo, loading } = useSystemConfig()

  return (
    <HolidayProvider area='auth'>
      <div className='relative isolate flex min-h-svh flex-col overflow-hidden'>
        <HolidayFall className='absolute inset-0 -z-5 size-full' />
        <div
          aria-hidden='true'
          className='absolute right-0 bottom-0 hidden h-[46%] w-[34%] md:block'
        >
          <ParticleField variant='ambient' />
        </div>
        <header className='relative flex h-(--public-header-height) items-center justify-between gap-4 px-4 md:px-9'>
          {loading ? (
            <Skeleton className='h-7 w-36' />
          ) : (
            <Link
              to='/'
              className='flex min-h-11 min-w-0 items-center gap-2.5 text-lg'
            >
              <img
                src={logo}
                alt=''
                className='size-7 shrink-0 rounded-full object-cover'
              />
              <span className='truncate'>{systemName}</span>
            </Link>
          )}
          <LanguageSwitcher />
        </header>
        <main className='relative mx-auto flex w-full max-w-[28.25rem] flex-1 flex-col justify-center gap-9 px-4 py-12'>
          {props.children}
        </main>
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
