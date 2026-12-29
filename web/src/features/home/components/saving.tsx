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
import { useQuery } from '@tanstack/react-query'
import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'
import { getBestQuotaSaving, publicPlansQueryOptions } from '@/features/plans'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'

/**
 * What a plan saves, on a screen of its own: the blocks of the page write the
 * figure and stay until the reader scrolls on. Hidden while no plan on sale
 * gives a saving to name.
 */
export function Saving(props: {
  /** Where the blocks of the page write the saving. */
  figureRef?: Ref<HTMLParagraphElement>
  /** Shows the saving as text where the blocks cannot write it. */
  figureText: boolean
}) {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const plans = useQuery(publicPlansQueryOptions).data ?? []

  // The heading promises only what the plans on sale give: the best saving
  // among those that include a GPT model.
  const saving = getBestQuotaSaving(
    plans
      .filter((item) => item.models.some((name) => /gpt/i.test(name)))
      .map((item) => item.plan)
  )
  if (!saving) return null
  const figures = {
    percent: saving.percent,
    tenths: formatNumber(saving.tenths, locale, { maximumFractionDigits: 1 }),
  }

  return (
    <section className='mx-auto flex w-full max-w-(--public-width) flex-col justify-center px-4 md:px-9 lg:min-h-svh'>
      <AnimateInView
        threshold={0.05}
        className='grid items-center gap-9 lg:grid-cols-[1fr_1.25fr]'
      >
        <div className='flex flex-col items-start'>
          <p className='type-eyebrow text-primary'>{t('Smaller bills')}</p>
          <h2 className='type-heading-lg relative mt-6'>
            <HolidayPile kind='text' />
            {t('GPT models up to {{percent}}% off', figures)}
          </h2>
          <p className='type-body mt-6 max-w-120'>
            {t(
              'One fixed price per period. You decide whether your balance takes over when your quota runs out, and how much it may spend a day.'
            )}
          </p>
        </div>
        {/* The heading says the same in words. */}
        <p
          ref={props.figureRef}
          aria-hidden='true'
          className={cn(
            'type-display slogan-accent flex h-56 items-center justify-center lg:h-104',
            !props.figureText && 'invisible'
          )}
        >
          {t('-{{percent}}%', figures)}
        </p>
      </AnimateInView>
    </section>
  )
}
