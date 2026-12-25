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
import type { HolidayThemeId } from '@/features/holiday/types'
import { createRandom } from '@/lib/particles'

import type { ParticleTargets } from './particle-targets'

type Color = [red: number, green: number, blue: number]

const AMBER: Color = [1, 0.66, 0.08]
const YELLOW: Color = [1, 0.82, 0.2]
const ORANGE: Color = [1, 0.42, 0.06]
const RED: Color = [1, 0.2, 0.15]
const PINK: Color = [1, 0.45, 0.7]
const VIOLET: Color = [0.56, 0.3, 1]
const TEAL: Color = [0.1, 0.72, 0.55]
const GREEN: Color = [0.12, 0.7, 0.4]
const WHITE: Color = [0.95, 0.94, 1]

/** What a holiday leaves on the brain; a colour named twice is more common. */
const DUST: Record<HolidayThemeId, Color[]> = {
  christmas: [WHITE, WHITE, [0.8, 0.88, 1]],
  newyear: [AMBER, VIOLET, WHITE, PINK],
  lunar: [RED, RED, [1, 0.6, 0.55]],
  valentine: [PINK, RED, [1, 0.75, 0.85]],
  eid: [YELLOW, AMBER, TEAL],
  easter: [GREEN, TEAL, PINK, YELLOW],
  midautumn: [AMBER, YELLOW],
  halloween: [ORANGE, VIOLET],
  diwali: [ORANGE, AMBER, YELLOW],
  thanksgiving: [ORANGE, RED, AMBER],
}

/** Covers the sides of the brain that face up, thinner towards its sides. */
export function dustBrain(
  targets: ParticleTargets,
  theme: HolidayThemeId
): ParticleTargets {
  const random = createRandom(20261225)
  const colors = DUST[theme]
  for (let i = 0; i < targets.count; i += 1) {
    const height = targets.brain[i * 3 + 1]
    const facingUp = targets.brainNormal[i * 3 + 1] + 0.14 * Math.sin(i * 0.7)
    const chance = (facingUp - 0.3) / 0.32
    if (height < -0.12 || random() > chance) continue
    const color = colors[Math.floor(random() * colors.length)]
    targets.brainColor.set(color, i * 3)
    targets.brainSize[i] = Math.max(0.95, targets.brainSize[i] * 1.12)
    targets.brain[i * 3 + 1] = height + 0.035 * random()
  }
  return targets
}
