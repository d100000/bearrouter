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
import { useEffect, useState, type RefObject } from 'react'

/** Under the header, which covers the upper edge, nothing is seen either. */
const HEADER_MARGIN = '-72px 0px 0px'

/** Whether the element has left the view over its upper edge. */
export function useScrolledPast(ref: RefObject<Element | null>): boolean {
  const [isPast, setIsPast] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) =>
        setIsPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
      { rootMargin: HEADER_MARGIN }
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref])

  return isPast
}
