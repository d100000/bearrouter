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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { HolidayCorner, HolidayPile } from '@/features/holiday'
import type { PricingModel } from '@/features/pricing/types'
import { useStatus } from '@/hooks/use-status'
import { getLobeIcon } from '@/lib/lobe-icon'

import {
  EXAMPLE_LANGUAGES,
  getExampleRequest,
  splitCode,
  type CodePart,
  type ExampleLanguage,
} from '../lib/example-request'

/** Stands in until the model list is known. */
const PLACEHOLDER_MODEL = 'your-model'

const PART_CLASS: Record<CodePart['kind'], string | undefined> = {
  plain: undefined,
  string: 'text-success',
  keyword: 'text-primary',
}

/** A first request to copy, for the model and the language of the reader. */
export function RequestExample(props: { models: PricingModel[] }) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const [language, setLanguage] = useState<ExampleLanguage>('python')
  const [chosenModel, setChosenModel] = useState<string | null>(null)
  const serverAddress =
    typeof status?.server_address === 'string' ? status.server_address : ''
  const baseUrl = (serverAddress || window.location.origin).replace(/\/+$/, '')
  const model = chosenModel ?? props.models[0]?.model_name ?? PLACEHOLDER_MODEL
  const example = getExampleRequest(language, baseUrl, model)

  return (
    <div className='flex min-w-0 flex-col gap-4'>
      {props.models.length > 1 && (
        <ToggleGroup
          aria-label={t('Model used in the example')}
          variant='outline'
          spacing={2}
          value={[model]}
          onValueChange={(value) => {
            // Pressing the chosen model again keeps it.
            if (value.length > 0) setChosenModel(value[0])
          }}
          className='flex-wrap'
        >
          {props.models.map((item) => (
            <ToggleGroupItem
              key={item.model_name}
              value={item.model_name}
              aria-label={item.model_name}
              title={item.model_name}
              className='aria-pressed:border-primary size-12 aria-pressed:outline-2'
            >
              {getLobeIcon(item.icon || item.vendor_icon, 24)}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <Tabs
        value={language}
        onValueChange={(value) => setLanguage(value as ExampleLanguage)}
        className='bg-background relative isolate gap-0 rounded-lg border'
      >
        <HolidayPile kind='box' />
        <HolidayCorner />
        <div className='flex items-center justify-between gap-3 border-b px-6'>
          <TabsList className='h-14'>
            {EXAMPLE_LANGUAGES.map((item) => (
              <TabsTrigger key={item.id} value={item.id} className='font-mono'>
                {item.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <CopyButton
            value={example}
            aria-label={t('Copy the example request')}
            className='-me-3'
          />
        </div>
        <TabsContent value={language}>
          <pre className='min-h-84 overflow-x-auto p-6 font-mono text-xs leading-relaxed'>
            <code>
              {splitCode(example).map((part, index) => (
                <span
                  // The parts of one request never move.
                  // eslint-disable-next-line react/no-array-index-key
                  key={index}
                  className={PART_CLASS[part.kind]}
                >
                  {part.text}
                </span>
              ))}
            </code>
          </pre>
        </TabsContent>
      </Tabs>
    </div>
  )
}
