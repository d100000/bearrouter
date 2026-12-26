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
import { useState, type ComponentProps } from 'react'

import { DEFAULT_LOGO } from '@/lib/constants'

/** The logo an administrator configured. When it does not load, the default
 * takes its place; when that fails too, nothing is drawn: the site name beside
 * it is enough, a broken image is not. */
export function SiteLogo(
  props: Omit<ComponentProps<'img'>, 'src' | 'alt' | 'onError'> & {
    src: string
    alt: string
  }
) {
  const [failed, setFailed] = useState<readonly string[]>([])
  const src = [props.src, DEFAULT_LOGO].find(
    (candidate) => candidate && !failed.includes(candidate)
  )
  if (!src) return null

  return (
    <img
      {...props}
      // A new element per address: a late error of the old one cannot count
      // against the new one.
      key={src}
      src={src}
      alt={props.alt}
      onError={() => setFailed((current) => [...current, src])}
    />
  )
}
