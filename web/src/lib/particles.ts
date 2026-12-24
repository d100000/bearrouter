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
/**
 * Geometry of the small particle drawings: outlined triangles that drift across
 * an area or circle its middle. Kept apart from the canvas so a frame depends
 * only on its inputs.
 */

/** Violet, amber, green, white and grey; the first two dominate. */
export const PARTICLE_COLORS = [
  '#8052ff',
  '#ffb829',
  '#15846e',
  '#ffffff',
  '#9a9a9a',
] as const

const COLOR_BAG = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 4]

export type ParticleVariant = 'ambient' | 'cluster'

type OrbitParticle = {
  kind: 'orbit'
  angle: number
  radius: number
  speed: number
}

type DriftParticle = {
  kind: 'drift'
  x: number
  y: number
  dx: number
  dy: number
}

export type Particle = (OrbitParticle | DriftParticle) & {
  size: number
  color: number
  rotation: number
  spin: number
  alpha: number
}

export type DrawnParticle = {
  x: number
  y: number
  size: number
  rotation: number
  color: number
  alpha: number
}

/** Small seeded generator, so a still frame looks the same on every visit. */
export function createRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function createParticles(
  variant: ParticleVariant,
  count: number
): Particle[] {
  const random = createRandom(20260726)
  return Array.from({ length: count }, (): Particle => {
    const look = {
      size: 1.4 + random() * 2.2,
      color: COLOR_BAG[Math.floor(random() * COLOR_BAG.length)],
      rotation: random() * Math.PI * 2,
      spin: (random() - 0.5) * 1.2,
    }
    if (variant === 'ambient') {
      return {
        ...look,
        kind: 'drift',
        x: random(),
        y: random(),
        dx: (random() - 0.5) * 0.012,
        dy: (random() - 0.5) * 0.012,
        alpha: 0.15 + random() * 0.4,
      }
    }
    return {
      ...look,
      kind: 'orbit',
      angle: random() * Math.PI * 2,
      // Denser towards the middle.
      radius: 0.42 * random() ** 1.6,
      speed: (0.15 + random() * 0.35) * (random() < 0.5 ? -1 : 1),
      alpha: 0.45 + random() * 0.55,
    }
  })
}

function wrap(value: number): number {
  return value - Math.floor(value)
}

/** Place one particle at a time given in seconds. */
export function placeParticle(
  particle: Particle,
  seconds: number,
  width: number,
  height: number
): DrawnParticle {
  const look = {
    size: particle.size,
    color: particle.color,
    rotation: particle.rotation + particle.spin * seconds,
    alpha: particle.alpha,
  }
  if (particle.kind === 'drift') {
    return {
      ...look,
      x: wrap(particle.x + particle.dx * seconds) * width,
      y: wrap(particle.y + particle.dy * seconds) * height,
    }
  }
  const angle = particle.angle + particle.speed * seconds
  const reach = particle.radius * Math.min(width, height)
  return {
    ...look,
    x: width / 2 + Math.cos(angle) * reach,
    y: height / 2 + Math.sin(angle) * reach,
  }
}
