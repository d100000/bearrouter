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
/** One number per model that the editor shows, with its accepted range. */
export type ModelRowField<Key extends string> = {
  key: Key
  label: string
  min: number
  max: number
  step: number
}

/** Input text of one model's numbers; parsed when the table is saved. */
export type ModelRowDraft<Key extends string> = {
  model: string
  values: Record<Key, string>
}

type ModelNumbers<Key extends string> = { model: string } & Record<Key, number>

export function toModelRowDrafts<Key extends string>(
  rows: readonly ModelNumbers<Key>[],
  keys: readonly Key[]
): ModelRowDraft<Key>[] {
  return rows.map((row) => ({
    model: row.model,
    values: Object.fromEntries(
      keys.map((key) => [key, String(row[key] ?? '')])
    ) as Record<Key, string>,
  }))
}

export function isModelRowValueValid<Key extends string>(
  text: string,
  field: ModelRowField<Key>
): boolean {
  const value = Number(text)
  return (
    text.trim() !== '' &&
    Number.isFinite(value) &&
    value >= field.min &&
    value <= field.max
  )
}

/** The numbers to save, or null while any input is outside its range. */
export function parseModelRows<Key extends string>(
  drafts: readonly ModelRowDraft<Key>[],
  fields: readonly ModelRowField<Key>[]
): ModelNumbers<Key>[] | null {
  const valid = drafts.every((draft) =>
    fields.every((field) =>
      isModelRowValueValid(draft.values[field.key], field)
    )
  )
  if (!valid) return null
  return drafts.map((draft) => ({
    model: draft.model,
    ...(Object.fromEntries(
      fields.map((field) => [field.key, Number(draft.values[field.key])])
    ) as Record<Key, number>),
  }))
}
