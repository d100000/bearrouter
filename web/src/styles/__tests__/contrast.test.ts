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
import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, test } from 'vitest'

import { getUserAvatarStyle } from '@/lib/avatar'

const css = readFileSync(path.resolve('src/styles/theme.css'), 'utf8')

/** Luminance of red, green and blue given from 0 to 1. */
function luminance(channels: number[]): number {
  const [red, green, blue] = channels.map((value) => {
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

/** Contrast of a token in theme.css on the black page. */
function contrastOnBlack(token: string): number {
  const color = css.match(new RegExp(`\\s${token}:\\s*(#[0-9a-f]{6});`))?.[1]
  if (!color) throw new Error(`${token} is not a plain colour`)
  const channels = [1, 3, 5].map(
    (start) => Number.parseInt(color.slice(start, start + 2), 16) / 255
  )
  return (luminance(channels) + 0.05) / 0.05
}

describe('text contrast on the black page', () => {
  test.each([
    ['--foreground', 21],
    ['--color-silver-mist', 21],
    ['--muted-foreground', 21],
    ['--sidebar-foreground', 21],
    ['--placeholder', 11],
    ['--text-color-primary', 9],
    ['--text-color-info', 9],
    ['--text-color-destructive', 9],
  ])('%s reaches %i:1', (token, minimum) => {
    expect(contrastOnBlack(token)).toBeGreaterThanOrEqual(minimum)
  })
})

test('the black letter of an avatar is readable on every generated colour', () => {
  for (let index = 0; index < 720; index += 1) {
    const style = getUserAvatarStyle(`user-${index}`)
    const [hue, saturation, lightness] = [
      ...String(style.backgroundColor).matchAll(/\d+/g),
    ].map(Number)
    const range = (saturation / 100) * Math.min(lightness, 100 - lightness)
    const channels = [0, 8, 4].map((shift) => {
      const step = (shift + hue / 30) % 12
      return (
        (lightness - range * Math.max(-1, Math.min(step - 3, 9 - step, 1))) /
        100
      )
    })

    expect(style.color).toBe('black')
    expect((luminance(channels) + 0.05) / 0.05).toBeGreaterThan(4.5)
  }
})
