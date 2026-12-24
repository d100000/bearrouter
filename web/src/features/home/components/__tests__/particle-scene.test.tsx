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
import { render } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'

import { ParticleScene } from '../particle-scene'

describe('particle scene', () => {
  afterEach(() => vi.restoreAllMocks())

  test('falls back to the simple particles without WebGL 2', () => {
    const contexts = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(null)
    const { container } = render(
      <ParticleScene
        brainRef={createRef()}
        bulbRef={createRef()}
        closingRef={createRef()}
      />
    )

    expect(contexts.mock.calls.map(([kind]) => kind)).toEqual(['webgl2', '2d'])
    expect(container.querySelectorAll('canvas')).toHaveLength(1)
  })

  test('stays out of the way of the pointer and of screen readers', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(
      <ParticleScene
        brainRef={createRef()}
        bulbRef={createRef()}
        closingRef={createRef()}
      />
    )

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstElementChild).toHaveClass('pointer-events-none')
  })
})
