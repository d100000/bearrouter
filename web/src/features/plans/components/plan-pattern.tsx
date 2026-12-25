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

import { useMemo } from 'react'

import { cn } from '@/lib/utils'

const WIDTH = 560
const HEIGHT = 350

type Pyramid = { path: string; isEdge: boolean; opacity: number }

/** The same seed draws the same picture, so a card keeps its face. */
function drawPyramids(seed: number, count: number): Pyramid[] {
  let state = seed
  const next = () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
  return Array.from({ length: count }, () => {
    const x = next() * WIDTH
    const y = next() * HEIGHT
    const radius = 4 + next() ** 2.4 * 22
    const turn = next() * Math.PI * 2
    const corner = (angle: number, reach = 1) =>
      `${(x + Math.cos(turn + angle) * radius * reach).toFixed(1)} ${(y + Math.sin(turn + angle) * radius * reach).toFixed(1)}`
    const [a, b, c, tip] = [
      corner(0),
      corner(2.1),
      corner(4.2),
      corner(1, 0.28),
    ]
    return {
      path: `M${a}L${b}L${c}ZM${a}L${tip}L${b}M${tip}L${c}`,
      isEdge: next() < 0.67,
      opacity: 0.25 + next() * 0.65,
    }
  })
}

/** The outlined pyramids of the home page as a still picture. */
export function PlanPattern(props: {
  seed: number
  count: number
  className?: string
}) {
  const { seed, count } = props
  const pyramids = useMemo(() => drawPyramids(seed, count), [seed, count])

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio='xMaxYMid slice'
      fill='none'
      aria-hidden='true'
      className={cn(
        'pointer-events-none absolute inset-0 size-full opacity-60',
        props.className
      )}
    >
      {pyramids.map((pyramid) => (
        <path
          key={pyramid.path}
          d={pyramid.path}
          opacity={pyramid.opacity}
          className={
            pyramid.isEdge
              ? 'stroke-(--plan-edge,var(--foreground))'
              : 'stroke-foreground'
          }
        />
      ))}
    </svg>
  )
}
