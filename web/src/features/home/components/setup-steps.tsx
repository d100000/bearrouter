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
import { CopyButton } from '@/components/copy-button'
import { HolidayCorner, HolidayPile } from '@/features/holiday'
import { useStatus } from '@/hooks/use-status'

/** Stands in until the model list is known. */
const PLACEHOLDER_MODEL = 'your-model'

function getExampleRequest(baseUrl: string, model: string): string {
  return `curl ${baseUrl}/v1/chat/completions \\
  -H "Authorization: Bearer $API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'`
}

export function SetupSteps(props: {
  exampleModel?: string
  formationRef: Ref<HTMLDivElement>
}) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const serverAddress =
    typeof status?.server_address === 'string' ? status.server_address : ''
  const baseUrl = (serverAddress || window.location.origin).replace(/\/+$/, '')
  const example = getExampleRequest(
    baseUrl,
    props.exampleModel ?? PLACEHOLDER_MODEL
  )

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
        'Any client that lets you set an OpenAI-compatible address works. Or try the request below first.'
      ),
    },
  ]

  return (
    <section className='mx-auto grid min-h-svh w-full max-w-7xl content-center gap-9 px-4 py-15 md:px-9 lg:grid-cols-[1fr_33rem] lg:items-center lg:gap-24'>
      {/* Room for the particles, which are drawn behind the page. */}
      <div
        ref={props.formationRef}
        aria-hidden='true'
        className='h-84 lg:h-[76svh]'
      />
      <div className='flex min-w-0 flex-col gap-12'>
        <AnimateInView>
          <h2 className='type-heading-sm relative'>
            <HolidayPile kind='text' />
            {t('Three steps to your first call')}
          </h2>
        </AnimateInView>
        <ol className='flex flex-col gap-7'>
          {steps.map((step, index) => (
            <AnimateInView
              key={step.title}
              as='li'
              delay={index * 90}
              className='flex gap-6'
            >
              <span
                aria-hidden='true'
                className='type-eyebrow text-warning w-6 shrink-0 pt-1.5 tabular-nums'
              >
                0{index + 1}
              </span>
              <div className='flex min-w-0 flex-col gap-1'>
                <h3 className='text-xl'>{step.title}</h3>
                <p className='text-base'>{step.text}</p>
              </div>
            </AnimateInView>
          ))}
        </ol>
        <AnimateInView className='bg-background relative isolate rounded-lg border'>
          <HolidayPile kind='box' />
          <HolidayCorner />
          <CopyButton
            value={example}
            aria-label={t('Copy the example request')}
            className='absolute top-1.5 right-1.5'
          />
          <pre className='overflow-x-auto p-6 pt-14 font-mono text-xs leading-relaxed sm:pt-6'>
            <code>{example}</code>
          </pre>
        </AnimateInView>
      </div>
    </section>
  )
}
