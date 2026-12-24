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
import { useEffect, useState } from 'react'

import { CHART_COLORS } from '@/lib/colors'
import { scaleToRootFont } from '@/lib/type-scale'

const LINE = 'rgba(255, 255, 255, 0.2)'
const AXIS_TEXT = '#ffffff'

let themeReadyPromise: Promise<void> | null = null

/**
 * Load VChart and register the site's chart look as its `dark` theme: brand
 * series colours, hairline grid, white labels and a black tooltip. Chart
 * specs only need `theme: 'dark'`.
 */
function prepareChartTheme(): Promise<void> {
  themeReadyPromise ??= import('@visactor/vchart').then(({ ThemeManager }) => {
    const base = ThemeManager.getTheme('dark')
    const fontFamily = getComputedStyle(document.body).fontFamily || undefined
    ThemeManager.registerTheme('dark', {
      ...base,
      background: 'transparent',
      fontFamily,
      token: {
        ...base.token,
        fontFamily,
        fontSize: scaleToRootFont(15),
        l4FontSize: scaleToRootFont(15),
        l5FontSize: scaleToRootFont(14),
        l6FontSize: scaleToRootFont(13),
      },
      colorScheme: {
        default: {
          dataScheme: [...CHART_COLORS],
          palette: {
            ...(base.colorScheme?.default as { palette?: object } | undefined)
              ?.palette,
            backgroundColor: '#000000',
            borderColor: LINE,
            shadowColor: 'rgba(0, 0, 0, 0)',
            hoverBackgroundColor: '#141414',
            sliderRailColor: LINE,
            sliderTrackColor: '#8052ff',
            popupBackgroundColor: '#000000',
            primaryFontColor: '#ffffff',
            secondaryFontColor: '#ffffff',
            tertiaryFontColor: AXIS_TEXT,
            axisLabelFontColor: AXIS_TEXT,
            axisGridColor: LINE,
            axisDomainColor: LINE,
          },
        },
      },
      component: {
        ...base.component,
        tooltip: {
          ...base.component?.tooltip,
          panel: {
            padding: 12,
            backgroundColor: '#000000',
            border: {
              color: 'rgba(255, 255, 255, 0.24)',
              width: 1,
              radius: 12,
            },
            shadow: { x: 0, y: 0, blur: 0, spread: 0, color: 'transparent' },
          },
        },
      },
    })
    ThemeManager.setCurrentTheme('dark')
  })
  return themeReadyPromise
}

/**
 * Chart theme state. `themeReady` tells a chart when it may render without
 * flashing VChart's own colours first.
 */
export function useChartTheme(): {
  resolvedTheme: 'dark' | 'light'
  themeReady: boolean
} {
  const [themeReady, setThemeReady] = useState(false)

  useEffect(() => {
    let cancelled = false
    void prepareChartTheme().then(() => {
      if (!cancelled) setThemeReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [])

  return { resolvedTheme: 'dark', themeReady }
}
