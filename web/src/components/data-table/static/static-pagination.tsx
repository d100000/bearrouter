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

import { Button } from '@/components/ui/button'

type StaticPaginationProps = {
  total: number
  /** The page shown, counted from 1. */
  page: number
  pageSize: number
  onPage: (page: number) => void
}

/** Record count with previous and next buttons, for a list loaded page by page. */
export function StaticPagination(props: StaticPaginationProps) {
  const { t } = useTranslation()
  return (
    <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
      <span>{t('{{count}} records', { count: props.total })}</span>
      <div className='flex gap-2'>
        <Button
          variant='outline'
          size='sm'
          disabled={props.page <= 1}
          onClick={() => props.onPage(props.page - 1)}
        >
          {t('Previous page')}
        </Button>
        <Button
          variant='outline'
          size='sm'
          disabled={props.page * props.pageSize >= props.total}
          onClick={() => props.onPage(props.page + 1)}
        >
          {t('Next page')}
        </Button>
      </div>
    </div>
  )
}
