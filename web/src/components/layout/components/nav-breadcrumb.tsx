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
import { useLocation } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { useSidebarView } from '@/hooks/use-sidebar-view'

import { checkIsActive } from '../lib/url-utils'

/** Where the open page sits in the sidebar: its group, then its entry. */
export function NavBreadcrumb() {
  const { t } = useTranslation()
  const href = useLocation({ select: (location) => location.href })
  const { navGroups, view } = useSidebarView()

  for (const group of navGroups) {
    const item = group.items.find((entry) => checkIsActive(href, entry))
    if (!item) continue
    return (
      <Breadcrumb className='ms-3 hidden min-w-0 md:block'>
        <BreadcrumbList className='flex-nowrap text-xs'>
          <BreadcrumbItem className='whitespace-nowrap'>
            {view ? t('System Settings') : group.title}
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem className='min-w-0'>
            <BreadcrumbPage className='truncate'>{item.title}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    )
  }
  return null
}
