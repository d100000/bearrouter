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
import { Box, MessageSquareText, SquareTerminal } from 'lucide-react'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

import { SubscriptionBadge, type OwnSubscription } from '@/features/plans'
import { getLobeIcon } from '@/lib/lobe-icon'
import { cn } from '@/lib/utils'

import { getVendorBadgeKind, type Vendor } from '../lib/popular-models'

/** Middle of the nth of `count` equal parts, in percent. */
function getMiddle(index: number, count: number): number {
  return ((index + 0.5) / count) * 100
}

/**
 * Curves between the middles of equal rows and one point in the middle, drawn
 * on a square that stretches to its place.
 */
function Routes(props: {
  count: number
  /** Which side the rows are on: requests run from left to right. */
  rows: 'start' | 'end'
  /** Draws them from the top down instead of from left to right. */
  down?: boolean
  className?: string
}) {
  const paths = Array.from({ length: props.count }, (_, index) => {
    const row = getMiddle(index, props.count)
    // The ends meet the bear a little apart, not all in one point.
    const hub = 50 + (row - 50) * 0.22
    const [from, to] = props.rows === 'start' ? [row, hub] : [hub, row]
    return props.down
      ? `M${from} 0 C${from} 55 ${to} 45 ${to} 100`
      : `M0 ${from} C55 ${from} 45 ${to} 100 ${to}`
  })

  return (
    <svg
      viewBox='0 0 100 100'
      preserveAspectRatio='none'
      fill='none'
      aria-hidden='true'
      className={cn('w-full', props.className)}
    >
      {paths.map((path) => (
        <path
          key={path}
          data-route=''
          d={path}
          className='stroke-line'
          vectorEffect='non-scaling-stroke'
        />
      ))}
    </svg>
  )
}

/**
 * What the site does, as a picture: many apps, one bear, every vendor. The
 * blocks of the page run along its routes. It names vendors and no models: a
 * model name on the home page is out of date with the next release.
 */
export function RouteMap(props: {
  vendors: Vendor[]
  ownSubscription: OwnSubscription | null
  mapRef?: Ref<HTMLDivElement>
}) {
  const { t } = useTranslation()
  const sources = [
    { label: t('Your app'), icon: Box },
    { label: t('Coding agent'), icon: SquareTerminal },
    { label: t('Chatbot'), icon: MessageSquareText },
  ]

  return (
    <div
      ref={props.mapRef}
      className='grid items-stretch lg:grid-cols-[13rem_1fr_9rem_1fr_20rem]'
    >
      <ul className='grid grid-cols-3 lg:auto-rows-fr lg:grid-cols-1'>
        {sources.map((source) => (
          <li key={source.label} className='flex items-center p-1 lg:px-0'>
            <span className='border-line-strong bg-background/70 flex min-h-14 w-full flex-col items-center justify-center gap-1.5 rounded-md border px-2 py-3 text-center text-sm font-semibold lg:flex-row lg:justify-start lg:gap-3 lg:px-5 lg:text-start lg:text-base'>
              <source.icon
                aria-hidden='true'
                className='text-primary size-5 shrink-0'
              />
              {source.label}
            </span>
          </li>
        ))}
      </ul>
      <div className='relative hidden lg:block'>
        <Routes
          count={sources.length}
          rows='start'
          className='absolute h-full'
        />
      </div>
      {/* A phone stacks the map, so these routes run down instead of across. */}
      <Routes
        count={sources.length}
        rows='start'
        down
        className='h-14 lg:hidden'
      />
      <div className='flex items-center justify-center'>
        <span className='border-plan-2 outline-plan-2-light size-30 rounded-lg border p-5 outline-8 outline-solid lg:size-36 lg:p-6'>
          <img src='/brand/bear-mark.svg' alt='' className='size-full' />
        </span>
      </div>
      <div className='relative hidden lg:block'>
        <Routes
          count={props.vendors.length}
          rows='end'
          className='absolute h-full'
        />
      </div>
      <ul className='mt-9 grid border-t lg:mt-0 lg:auto-rows-fr lg:border-0'>
        {props.vendors.map((vendor) => (
          <li
            key={vendor.name}
            className='flex items-center border-b py-3 lg:border-0 lg:py-1.5'
          >
            <div className='lg:border-line-strong lg:bg-background/70 flex w-full flex-wrap items-center gap-x-3 gap-y-1 lg:min-h-18 lg:rounded-md lg:border lg:px-5 lg:py-3'>
              {vendor.icon && (
                <span aria-hidden='true' className='shrink-0'>
                  {getLobeIcon(vendor.icon, 24)}
                </span>
              )}
              <p className='min-w-0 flex-1 text-base font-semibold break-words'>
                {vendor.name}
              </p>
              <SubscriptionBadge
                kind={getVendorBadgeKind(vendor, props.ownSubscription)}
              />
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
