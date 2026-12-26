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
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import type { PricingModel } from '@/features/pricing/types'

import { RequestExample } from './request-example'

/** How to start: three steps beside a request that is ready to copy. */
export function SetupSteps(props: { models: PricingModel[] }) {
  const { t } = useTranslation()
  const steps = [
    {
      title: t('Create an account'),
      text: t('Sign up, and your first API key is already waiting for you.'),
    },
    {
      title: t('Copy your key'),
      text: t(
        'The console shows the key and the API address side by side, ready to copy.'
      ),
    },
    {
      title: t('Paste both into your client'),
      text: t(
        'Any client that lets you set an OpenAI-compatible address works. Or try the example request first.'
      ),
    },
  ]

  return (
    <section className='mx-auto grid w-full max-w-(--public-width) gap-12 px-4 md:px-9 lg:grid-cols-[1fr_36rem] lg:items-center lg:gap-18'>
      <div className='flex min-w-0 flex-col gap-9'>
        <AnimateInView>
          <h2 className='type-heading-sm relative'>
            <HolidayPile kind='text' />
            {t('Three steps to your first call')}
          </h2>
        </AnimateInView>
        <ol className='text-pane flex flex-col gap-7 [--text-pane-top:-1rem]'>
          {steps.map((step, index) => (
            <AnimateInView
              key={step.title}
              as='li'
              delay={index * 90}
              className='flex gap-6'
            >
              <span
                aria-hidden='true'
                className='type-eyebrow text-primary w-6 shrink-0 pt-1.5 tabular-nums'
              >
                0{index + 1}
              </span>
              <div className='flex min-w-0 flex-col gap-1'>
                <h3 className='text-xl font-semibold'>{step.title}</h3>
                <p className='text-base'>{step.text}</p>
              </div>
            </AnimateInView>
          ))}
        </ol>
      </div>
      <AnimateInView className='min-w-0'>
        <RequestExample models={props.models} />
      </AnimateInView>
    </section>
  )
}
