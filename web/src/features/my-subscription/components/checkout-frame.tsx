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
import type { ReactNode } from 'react'

import { BearOrbit } from '@/components/bear-orbit'
import { SystemBrand } from '@/components/layout/components/system-brand'
import { PlanPattern } from '@/features/plans'
import { cn } from '@/lib/utils'

/**
 * The page of a purchase: what is bought on one side, what to do on the other.
 * On a phone the second half lies over the first like a sheet from below.
 */
export function CheckoutFrame(props: {
  toneClassName: string
  /** Beside the logo, for example the way back. */
  action?: ReactNode
  lead: ReactNode
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'public-page checkout-lead md:bg-background flex min-h-svh flex-col md:grid md:grid-cols-2',
        props.toneClassName
      )}
    >
      <header className='checkout-side relative overflow-hidden px-4 pt-3 pb-12 md:sticky md:top-0 md:flex md:min-h-svh md:flex-col md:self-start md:px-9 md:pt-6 md:pb-0 lg:px-15'>
        <PlanPattern
          seed={4111}
          count={42}
          className='mask-l-from-25% mask-l-to-80% md:mask-b-from-20% md:mask-b-to-60%'
        />
        <div className='relative mx-auto flex w-full max-w-lg flex-col gap-6 md:me-0 md:gap-9'>
          <div className='-ms-1.5 flex items-center justify-between gap-3'>
            <SystemBrand variant='inline' />
            {props.action}
          </div>
          {props.lead}
        </div>
        <BearOrbit className='-mx-9 mt-auto max-h-72 min-h-48 flex-1 max-md:hidden lg:-mx-15' />
      </header>
      <main className='max-md:bg-raised max-md:border-line-strong max-md:animate-in max-md:slide-in-from-bottom-24 relative -mt-6 px-4 pt-3 pb-9 max-md:grow max-md:rounded-t-xl max-md:border-t max-md:duration-300 md:mt-0 md:px-9 md:pt-15 lg:px-15'>
        <div
          aria-hidden='true'
          className='bg-line-strong mx-auto mb-4.5 h-1 w-10 rounded-full md:hidden'
        />
        <div className='mx-auto max-w-lg md:ms-0'>{props.children}</div>
      </main>
    </div>
  )
}

/** The name of the purchase and its price, as large as the page allows. */
export function CheckoutHeadline(props: {
  subject: string
  amount: ReactNode
  note?: ReactNode
}) {
  return (
    <div className='flex flex-col gap-1.5'>
      <h1 className='text-base font-semibold break-words'>{props.subject}</h1>
      <div className='type-heading-lg tabular-nums'>{props.amount}</div>
      {props.note && <p className='text-sm text-pretty'>{props.note}</p>}
    </div>
  )
}
