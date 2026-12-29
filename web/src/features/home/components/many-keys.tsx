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
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { HolidayPile } from '@/features/holiday'

/**
 * The trouble that the site ends, said once. The blocks of the page have just
 * come apart behind it and lie all over the screen, before the routes gather
 * them again.
 */
export function ManyKeys() {
  const { t } = useTranslation()

  return (
    <section className='mx-auto flex min-h-[72svh] w-full max-w-(--public-width) items-center justify-center px-4 md:px-9'>
      <AnimateInView className='text-pane'>
        <h2 className='type-heading-lg hero-title relative max-w-[16em] text-center'>
          <HolidayPile kind='text' />
          {t('Every vendor has its own key and its own bill.')}
        </h2>
      </AnimateInView>
    </section>
  )
}
