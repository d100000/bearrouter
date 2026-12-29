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
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Cuts a language file down to the texts of the home page, for the import
 * `./locales/<language>.json?home`. A visitor who arrives there reads the
 * first screen before the other ten thousand texts of the site have loaded.
 *
 * Which texts those are is read from the source: every key that a file of the
 * folders below writes as a string. Text added to the home page is included
 * with the next build, and a text that this misses shows in English until the
 * whole language file has arrived.
 */
const HOME_SOURCES = [
  'src/features/home',
  'src/features/plans',
  'src/features/holiday',
  'src/features/errors',
  'src/components',
  'src/hooks',
  'src/lib',
  'src/routes/__root.tsx',
  'src/routes/index.tsx',
]
const SOURCE_FILE = /\.(ts|tsx)$/
const SKIPPED = /__tests__|[\\/]admin[\\/]/
const STRING =
  /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g

/** Every string that the source writes, without its quotes. */
export function readStrings(source) {
  const strings = new Set()
  for (const match of source.matchAll(STRING)) {
    const text = match[1] ?? match[2] ?? match[3]
    strings.add(text.replaceAll(/\\(['"`\\])/g, '$1'))
  }
  return strings
}

/** The texts whose keys are among the strings. */
export function pickTexts(translation, strings) {
  return Object.fromEntries(
    Object.entries(translation).filter(([key]) => strings.has(key))
  )
}

function listFiles(target) {
  if (!fs.existsSync(target)) return []
  if (fs.statSync(target).isFile()) return [target]
  return fs
    .readdirSync(target, { recursive: true })
    .map((name) => path.join(target, name))
    .filter((file) => SOURCE_FILE.test(file) && !SKIPPED.test(file))
}

export default function homeTextsLoader(source) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
  const strings = new Set()
  for (const target of HOME_SOURCES) {
    const place = path.join(root, target)
    if (fs.existsSync(place) && fs.statSync(place).isDirectory()) {
      this.addContextDependency(place)
    } else {
      this.addDependency(place)
    }
    for (const file of listFiles(place)) {
      for (const text of readStrings(fs.readFileSync(file, 'utf8'))) {
        strings.add(text)
      }
    }
  }
  const { translation } = JSON.parse(source)
  return JSON.stringify({ translation: pickTexts(translation, strings) })
}
