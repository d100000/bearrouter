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
import { Check, Sparkle } from 'lucide-react'
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'

import { BearOrbit } from '@/components/bear-orbit'
import { Button } from '@/components/ui/button'
import { HolidayPile } from '@/features/holiday'
import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

import type { Vendor } from '../lib/popular-models'
import { StartButton } from './start-button'
import { VendorStrip } from './vendor-strip'

export function Hero(props: {
  vendors: Vendor[]
  bearRef: RefObject<HTMLDivElement | null>
  bearPicture: boolean
}) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()

  return (
    <section className='flex min-h-svh flex-col overflow-x-clip pt-(--public-header-height)'>
      <div className='relative mx-auto flex w-full max-w-(--public-width) flex-1 flex-col px-4 md:px-9 lg:flex-row lg:items-center'>
        <div className='@container relative z-10 flex flex-col items-start pt-12 lg:w-1/2 lg:py-15'>
          <p className='type-eyebrow text-primary flex items-center gap-2'>
            <Sparkle aria-hidden='true' className='size-4 fill-current' />
            <span>
              {/* A name keeps its own capitals. */}
              <span className='normal-case'>{systemName}</span>
              <span aria-hidden='true'> · </span>
              {t('AI API subscription')}
            </span>
          </p>
          {/* The slogan is two sentences, one to a line: the size follows the
              column. Chinese and Japanese lines are shorter, so larger; French
              lines are longer, so smaller. */}
          <h1
            className={cn(
              'type-display relative mt-6 [--type-display-max:calc(var(--public-width)*0.075)] [--type-display-min:2rem]',
              '[--type-display-fluid:12.5cqi] [:lang(fr)_&]:[--type-display-fluid:9.2cqi] [:lang(ja)_&]:[--type-display-fluid:13cqi] [:lang(ru)_&]:[--type-display-fluid:11.8cqi] [:lang(vi)_&]:[--type-display-fluid:11.3cqi] [:lang(zh)_&]:[--type-display-fluid:18cqi]'
            )}
          >
            <HolidayPile kind='text' />
            <span className='block'>{t('Stronger models.')}</span>{' '}
            <span className='slogan-accent block w-fit'>
              {t('Smaller bills.')}
            </span>
          </h1>
          <p className='type-body mt-6 max-w-120'>
            {t(
              'One key and one address for every model on this site, at a fixed price. When your quota runs out, you can keep going on your balance.'
            )}
          </p>
          <div className='mt-9 flex flex-wrap items-center gap-3'>
            <StartButton />
            <Button size='lg' variant='outline' render={<Link to='/plans' />}>
              {t('See plans')}
            </Button>
          </div>
          <ul className='mt-9 flex flex-col gap-2.5 text-sm'>
            {[
              t('Low price and stable, 99.99% average SLA'),
              t('100% official sources, never faked, checked 24 hours a day'),
            ].map((promise) => (
              <li key={promise} className='flex items-start gap-2.5'>
                <Check
                  aria-hidden='true'
                  className='text-primary mt-0.5 size-4 shrink-0'
                />
                <span className='min-w-0'>{promise}</span>
              </li>
            ))}
          </ul>
        </div>
        <BearOrbit
          stageRef={props.bearRef}
          empty={!props.bearPicture}
          className='-mx-4 h-96 md:-mx-9 md:h-120 lg:absolute lg:inset-y-0 lg:left-[40%] lg:mx-0 lg:my-auto lg:h-full lg:max-h-[calc(var(--public-width)*0.53)] lg:w-[74%]'
        />
      </div>
      <VendorStrip vendors={props.vendors} />
    </section>
  )
}
