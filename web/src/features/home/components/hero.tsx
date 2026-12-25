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
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

import { HolidayPile } from '@/features/holiday'
import { useSystemConfig } from '@/hooks/use-system-config'
import { cn } from '@/lib/utils'

import { StartButton } from './start-button'

export function Hero(props: { formationRef: Ref<HTMLDivElement> }) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()

  return (
    <section className='relative mx-auto flex min-h-svh w-full max-w-7xl flex-col px-4 pt-(--public-header-height) md:px-9 lg:flex-row lg:items-center'>
      <div className='@container relative z-10 flex flex-col items-start pt-12 lg:w-1/2 lg:pt-0 lg:pb-(--public-header-height)'>
        {/* The slogan is two sentences, one to a line: the size follows the
            column. Chinese and Japanese lines are shorter, so larger; French
            lines are longer, so smaller. */}
        <h1
          className={cn(
            'type-display relative [--type-display-max:6rem] [--type-display-min:2rem]',
            '[--type-display-fluid:11.5cqi] [:lang(fr)_&]:[--type-display-fluid:9.2cqi] [:lang(ja)_&]:[--type-display-fluid:13cqi] [:lang(zh)_&]:[--type-display-fluid:18cqi]'
          )}
        >
          <HolidayPile kind='text' />
          <span className='block'>{t('Stronger models.')}</span>{' '}
          <span className='block'>{t('Smaller bills.')}</span>
        </h1>
        <p className='type-eyebrow text-warning mt-9'>
          {/* A name keeps its own capitals. */}
          <span className='normal-case'>{systemName}</span>
          <span aria-hidden='true'> · </span>
          {t('AI API subscription')}
        </p>
        <p className='type-body mt-3 max-w-110'>
          {t(
            'One key and one address for every model on this site, at a fixed price. When your quota runs out, you can keep going on your balance.'
          )}
        </p>
        <div className='mt-9 flex flex-wrap items-center gap-x-6 gap-y-3'>
          <StartButton />
          <Link
            to='/plans'
            className='type-eyebrow hover:text-warning py-3 transition-colors'
          >
            {t('See plans')}
          </Link>
        </div>
      </div>
      {/* Room for the particles, which are drawn behind the page. */}
      <div
        ref={props.formationRef}
        aria-hidden='true'
        className='min-h-84 flex-1 lg:absolute lg:top-(--public-header-height) lg:-right-[4%] lg:bottom-0 lg:w-[58%]'
      />
    </section>
  )
}
