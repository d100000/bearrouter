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

import type { CSSProperties, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useMediaQuery } from '@/hooks/use-media-query'
import { cn } from '@/lib/utils'

import { localizedField } from '../lib/localized'
import { getPlanToneClass } from '../lib/tone'
import type { PlanPeriod, PublicPlan } from '../types'
import { PlanPassFace } from './plan-pass'
import { PlanSegments } from './plan-segments'

/** Cards further from the chosen one than this are out of sight. */
const VISIBLE_NEIGHBOURS = 2
/** How far the front card leans towards the pointer, in degrees. */
const MAX_LEAN = 7

type PlanDeckProps = {
  plans: PublicPlan[]
  period: PlanPeriod
  value: number
  currentPlanId?: number
  onChange: (planId: number) => void
}

/** The plans as a fan of cards: the chosen one in front, its neighbours beside. */
export function PlanDeck(props: PlanDeckProps) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage || i18n.language
  const isStill = useMediaQuery('(prefers-reduced-motion: reduce)')
  const { plans } = props
  const chosen = plans.findIndex((item) => item.plan.id === props.value)

  const lean = (event: PointerEvent<HTMLDivElement>) => {
    if (isStill || event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    const x = (event.clientX - box.left) / box.width - 0.5
    const y = (event.clientY - box.top) / box.height - 0.5
    event.currentTarget.style.setProperty(
      '--front-x',
      `${-y * MAX_LEAN * 2}deg`
    )
    event.currentTarget.style.setProperty('--front-y', `${x * MAX_LEAN * 2}deg`)
  }
  const straighten = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.removeProperty('--front-x')
    event.currentTarget.style.removeProperty('--front-y')
  }

  return (
    <div className='flex w-full flex-col items-center gap-4.5'>
      <div
        className='plan-deck w-full'
        onPointerMove={lean}
        onPointerLeave={straighten}
      >
        {plans.map((item, index) => {
          const offset = index - chosen
          const distance = Math.abs(offset)
          if (distance > VISIBLE_NEIGHBOURS) return null
          return (
            <div
              key={item.plan.id}
              className={cn(
                'plan-pass max-w-[84vw]',
                getPlanToneClass(index, plans.length),
                offset === 0 &&
                  '[--lean-x:var(--front-x,0deg)] [--lean-y:var(--front-y,0deg)]'
              )}
              style={
                {
                  '--offset': offset,
                  '--distance': distance,
                  zIndex: VISIBLE_NEIGHBOURS - distance,
                } as CSSProperties
              }
            >
              <PlanPassFace
                item={item}
                period={props.period}
                isCurrent={item.plan.id === props.currentPlanId}
              />
              {offset !== 0 && (
                // The names below do the same for the keyboard.
                <button
                  type='button'
                  tabIndex={-1}
                  aria-label={t('Show {{plan}}', {
                    plan: localizedField(item.plan, 'title', language),
                  })}
                  className='absolute inset-0 rounded-xl'
                  onClick={() => props.onChange(item.plan.id)}
                />
              )}
            </div>
          )
        })}
      </div>
      {plans.length > 1 && (
        <PlanSegments
          label={t('Plan')}
          value={String(props.value)}
          options={plans.map((item) => ({
            value: String(item.plan.id),
            label: localizedField(item.plan, 'title', language),
          }))}
          onChange={(value) => props.onChange(Number(value))}
        />
      )}
    </div>
  )
}
