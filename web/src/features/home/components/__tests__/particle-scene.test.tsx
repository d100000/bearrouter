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

  test('reports a browser without WebGL 2, so that the picture can stand in', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const onUnsupported = vi.fn()
    render(
      <ParticleScene
        openingRef={createRef()}
        routesRef={createRef()}
        figureRef={createRef()}
        closingRef={createRef()}
        onUnsupported={onUnsupported}
      />
    )

    expect(onUnsupported).toHaveBeenCalledOnce()
  })

  test('stays out of the way of the pointer and of screen readers', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { container } = render(
      <ParticleScene
        openingRef={createRef()}
        routesRef={createRef()}
        figureRef={createRef()}
        closingRef={createRef()}
        onUnsupported={() => {}}
      />
    )

    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true')
    expect(container.firstElementChild).toHaveClass('pointer-events-none')
  })
})
