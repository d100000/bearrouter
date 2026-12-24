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

import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import {
  DEFAULT_INTERFACE_LANGUAGE,
  INTERFACE_LANGUAGE_OPTIONS,
  type InterfaceLanguageCode,
} from '@/i18n/languages'

import { SettingsForm } from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import { useUpdateOption } from '../hooks/use-update-option'

type LanguagesSectionProps = {
  defaultValues: {
    enabled: InterfaceLanguageCode[]
    defaultLanguage: string
  }
}

export function LanguagesSection(props: LanguagesSectionProps) {
  const { t } = useTranslation()
  const updateOption = useUpdateOption()
  const [enabled, setEnabled] = useState(props.defaultValues.enabled)
  const [chosenDefault, setChosenDefault] = useState(
    props.defaultValues.defaultLanguage
  )
  // Turning off the default language hands its role to Simplified Chinese.
  const defaultLanguage =
    enabled.find((code) => code === chosenDefault) ?? DEFAULT_INTERFACE_LANGUAGE

  const enabledChanged = enabled.join() !== props.defaultValues.enabled.join()
  const defaultChanged = defaultLanguage !== props.defaultValues.defaultLanguage

  const handleSave = async () => {
    try {
      if (enabledChanged) {
        await updateOption.mutateAsync({
          key: 'language_setting.enabled',
          value: JSON.stringify(enabled),
        })
      }
      if (defaultChanged) {
        await updateOption.mutateAsync({
          key: 'language_setting.default',
          value: defaultLanguage,
        })
      }
    } catch {
      // The mutation reports its own error; the choice stays for a retry.
    }
  }

  return (
    <SettingsSection title={t('Languages')}>
      <SettingsForm
        onSubmit={(event) => {
          event.preventDefault()
          void handleSave()
        }}
      >
        <SettingsPageFormActions
          onSave={() => void handleSave()}
          isSaving={updateOption.isPending}
          isSaveDisabled={!enabledChanged && !defaultChanged}
        />
        <fieldset className='space-y-3'>
          <legend className='text-sm font-medium'>
            {t('Languages visitors can choose')}
          </legend>
          <p className='text-muted-foreground text-xs'>
            {t(
              'Simplified Chinese is always on. A visitor whose language is off sees the default language.'
            )}
          </p>
          {INTERFACE_LANGUAGE_OPTIONS.map((option) => (
            <Label key={option.code} className='w-fit font-normal'>
              <Checkbox
                checked={enabled.includes(option.code)}
                disabled={
                  option.code === DEFAULT_INTERFACE_LANGUAGE ||
                  updateOption.isPending
                }
                onCheckedChange={(checked) =>
                  setEnabled((current) =>
                    INTERFACE_LANGUAGE_OPTIONS.map((item) => item.code).filter(
                      (code) =>
                        code === option.code ? checked : current.includes(code)
                    )
                  )
                }
              />
              {option.label}
            </Label>
          ))}
        </fieldset>
        <div className='space-y-1.5'>
          <Label htmlFor='default-language'>{t('Default language')}</Label>
          <NativeSelect
            id='default-language'
            className='w-full sm:w-64'
            value={defaultLanguage}
            disabled={updateOption.isPending}
            onChange={(event) => setChosenDefault(event.target.value)}
          >
            {INTERFACE_LANGUAGE_OPTIONS.filter((option) =>
              enabled.includes(option.code)
            ).map((option) => (
              <NativeSelectOption key={option.code} value={option.code}>
                {option.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <p className='text-muted-foreground text-xs'>
            {t(
              'Used when neither the visitor nor the browser asks for an enabled language.'
            )}
          </p>
        </div>
      </SettingsForm>
    </SettingsSection>
  )
}
