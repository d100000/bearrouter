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
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

import { StartButton } from './start-button'

/** The end of the page mirrors its start: the brain and the same one step. */
export function Closing(props: { formationRef: Ref<HTMLDivElement> }) {
  const { t } = useTranslation()

  return (
    <section className='mx-auto grid min-h-[90svh] w-full max-w-7xl content-center gap-9 px-4 md:px-9 lg:grid-cols-2 lg:items-center lg:gap-24'>
      <AnimateInView className='flex flex-col items-start'>
        <h2 className='type-heading-lg'>{t('Start with one key')}</h2>
        <p className='type-body mt-6 max-w-110'>
          {t('Pick a plan, or pay as you go from your balance.')}
        </p>
        <div className='mt-9'>
          <StartButton />
        </div>
      </AnimateInView>
      {/* Room for the particles, which are drawn behind the page. */}
      <div
        ref={props.formationRef}
        aria-hidden='true'
        className='h-84 lg:h-[70svh]'
      />
    </section>
  )
}
