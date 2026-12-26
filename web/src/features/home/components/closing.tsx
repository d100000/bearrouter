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
import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { BearOrbit } from '@/components/bear-orbit'
import { HolidayPile } from '@/features/holiday'
import { useSystemConfig } from '@/hooks/use-system-config'

import { StartButton } from './start-button'

/** The end of the page mirrors its start: the bear, the name and the slogan. */
export function Closing(props: {
  bearRef: RefObject<HTMLDivElement | null>
  bearPicture: boolean
}) {
  const { t } = useTranslation()
  const { systemName } = useSystemConfig()

  return (
    <section className='flex flex-col items-center overflow-x-clip px-4 pb-24 text-center'>
      <BearOrbit
        stageRef={props.bearRef}
        empty={!props.bearPicture}
        className='h-96 w-screen max-w-(--public-width) md:h-[calc(var(--public-width)*0.375)]'
      />
      <AnimateInView className='relative flex flex-col items-center'>
        <p className='type-eyebrow text-primary'>
          {t('Stronger models')}
          <span aria-hidden='true'> · </span>
          {t('Smaller bills')}
        </p>
        <h2 className='type-display relative mt-6 [--type-display-max:calc(var(--public-width)*0.075)]'>
          <HolidayPile kind='text' />
          {systemName}
        </h2>
        <p className='type-body mt-6 max-w-110'>
          {t('Pick a plan, or pay as you go from your balance.')}
        </p>
        <div className='mt-9'>
          <StartButton />
        </div>
      </AnimateInView>
    </section>
  )
}
