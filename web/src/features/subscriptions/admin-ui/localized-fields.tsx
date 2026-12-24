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
import { useEffect, useState } from 'react'
import { useFormContext, useFormState } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'

import { OptionTabs } from './option-tabs'

type LocalizedFieldDef = {
  /** Name of the main field; the other languages live in `i18n.<locale>.<name>`. */
  name: string
  label: string
  placeholder?: string
  multiline?: boolean
}

type LanguageTab = 'main' | 'en' | 'zh-TW'

/**
 * Fields with one version per language. Simplified Chinese is the main field
 * and required; the others are optional and fall back to it. Languages are
 * listed under their own names.
 */
export function LocalizedFields(props: { fields: LocalizedFieldDef[] }) {
  const { t } = useTranslation()
  const { control } = useFormContext()
  const { errors, submitCount } = useFormState({ control })
  const [language, setLanguage] = useState<LanguageTab>('main')
  const mainInvalid = props.fields.some((field) => errors[field.name])

  // A rejected main field must be visible, whichever language is open.
  useEffect(() => {
    if (submitCount > 0 && mainInvalid) setLanguage('main')
  }, [submitCount, mainInvalid])

  return (
    <div className='min-w-0 space-y-4'>
      <OptionTabs<LanguageTab>
        aria-label={t('Content language')}
        value={language}
        onChange={setLanguage}
        options={[
          { value: 'main', label: '简体中文' },
          { value: 'en', label: 'English' },
          { value: 'zh-TW', label: '繁體中文' },
        ]}
      />
      {language === 'main' ? null : (
        <p className='text-muted-foreground text-xs'>
          {t('Optional. Empty fields show the Simplified Chinese text.')}
        </p>
      )}
      {props.fields.map((definition) => {
        const name =
          language === 'main'
            ? definition.name
            : `i18n.${language}.${definition.name}`
        return (
          <FormField
            key={name}
            control={control}
            name={name}
            render={({ field }) => (
              <FormItem>
                <FormLabel>{definition.label}</FormLabel>
                <FormControl>
                  {definition.multiline ? (
                    <Textarea
                      {...field}
                      rows={4}
                      placeholder={definition.placeholder}
                    />
                  ) : (
                    <Input {...field} placeholder={definition.placeholder} />
                  )}
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )
      })}
    </div>
  )
}
