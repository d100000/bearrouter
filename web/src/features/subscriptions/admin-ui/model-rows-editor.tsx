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
import { Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Combobox } from '@/components/ui/combobox'
import { Input } from '@/components/ui/input'

import {
  isModelRowValueValid,
  type ModelRowDraft,
  type ModelRowField,
} from './model-rows'

/**
 * A table with one row per model and a few numbers in each. Choosing a model
 * at the bottom adds its row, so a model cannot appear twice.
 */
export function ModelRowsEditor<Key extends string>(props: {
  rows: ModelRowDraft<Key>[]
  onChange: (rows: ModelRowDraft<Key>[]) => void
  fields: readonly ModelRowField<Key>[]
  /** Models that can be added. */
  models: readonly string[]
  /** Values of a new row. */
  initialValues: Record<Key, string>
  emptyText: string
  /** A remark under a row, for example a price below cost. */
  renderNote?: (row: ModelRowDraft<Key>) => ReactNode
}) {
  const { t } = useTranslation()
  const used = new Set(props.rows.map((row) => row.model))

  return (
    <div className='min-w-0 space-y-3'>
      {props.rows.length === 0 ? (
        <p className='text-muted-foreground text-sm'>{props.emptyText}</p>
      ) : (
        <ul className='divide-border divide-y'>
          {props.rows.map((row) => (
            <li key={row.model} className='space-y-1 py-3'>
              <div className='flex flex-wrap items-end gap-3'>
                <span className='min-w-0 basis-full self-center break-all sm:flex-1 sm:basis-40'>
                  {row.model}
                </span>
                {props.fields.map((field) => (
                  <label
                    key={field.key}
                    className='text-muted-foreground min-w-0 flex-1 space-y-1 text-xs sm:max-w-32'
                  >
                    <span>{field.label}</span>
                    <Input
                      type='number'
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      value={row.values[field.key]}
                      aria-label={`${row.model}: ${field.label}`}
                      aria-invalid={
                        !isModelRowValueValid(row.values[field.key], field)
                      }
                      onChange={(event) =>
                        props.onChange(
                          props.rows.map((item) =>
                            item.model === row.model
                              ? {
                                  ...item,
                                  values: {
                                    ...item.values,
                                    [field.key]: event.target.value,
                                  },
                                }
                              : item
                          )
                        )
                      }
                    />
                  </label>
                ))}
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  aria-label={t('Remove {{model}}', { model: row.model })}
                  onClick={() =>
                    props.onChange(
                      props.rows.filter((item) => item.model !== row.model)
                    )
                  }
                >
                  <Trash2 aria-hidden='true' />
                </Button>
              </div>
              {props.renderNote?.(row)}
            </li>
          ))}
        </ul>
      )}
      <Combobox
        options={props.models
          .filter((model) => !used.has(model))
          .map((model) => ({ value: model, label: model }))}
        value=''
        onValueChange={(model) => {
          if (!model || used.has(model)) return
          props.onChange([
            ...props.rows,
            { model, values: { ...props.initialValues } },
          ])
        }}
        aria-label={t('Add a model...')}
        placeholder={t('Add a model...')}
        className='w-full sm:max-w-sm'
      />
    </div>
  )
}
