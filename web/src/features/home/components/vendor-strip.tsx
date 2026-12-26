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

import { getLobeIcon } from '@/lib/lobe-icon'

import type { Vendor } from '../lib/popular-models'

/** Whose models the site carries, along the foot of the first screen. */
export function VendorStrip(props: { vendors: Vendor[] }) {
  const { t } = useTranslation()
  if (props.vendors.length === 0) return null

  return (
    <div className='relative z-10 mx-auto w-full max-w-(--public-width) px-4 md:px-9'>
      <ul
        aria-label={t('Vendors')}
        className='flex flex-wrap items-center justify-center gap-x-9 gap-y-4 border-y py-6 lg:justify-around lg:py-9'
      >
        {props.vendors.map((vendor) => (
          <li
            key={vendor.name}
            className='flex items-center gap-2.5 text-lg font-semibold lg:text-xl'
          >
            {vendor.icon && (
              <span aria-hidden='true'>{getLobeIcon(vendor.icon, 28)}</span>
            )}
            {vendor.name}
          </li>
        ))}
      </ul>
    </div>
  )
}
