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

import { Skeleton } from '@/components/ui/skeleton'

import { VIEW_MODES, type ViewMode } from '../constants'

export interface LoadingSkeletonProps {
  viewMode?: ViewMode
}

export function LoadingSkeleton(props: LoadingSkeletonProps) {
  const { t } = useTranslation()
  const isTable = props.viewMode === VIEW_MODES.TABLE

  return (
    <div
      role='status'
      aria-busy='true'
      aria-label={t('Loading...')}
      className='mt-9 flex flex-col gap-6'
    >
      <Skeleton className='h-11 w-full max-w-md' />
      <Skeleton className='h-8 w-full max-w-xs' />
      <div className='flex flex-col border-t'>
        {Array.from({ length: isTable ? 10 : 5 }, (_, index) =>
          isTable ? (
            <div key={index} className='flex gap-6 border-b py-4'>
              <Skeleton className='h-5 w-40' />
              <Skeleton className='h-5 flex-1' />
            </div>
          ) : (
            <div
              key={index}
              className='grid gap-x-12 gap-y-6 border-b py-9 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]'
            >
              <div className='flex flex-col gap-3'>
                <Skeleton className='h-8 w-60 max-w-full' />
                <Skeleton className='h-4 w-full max-w-120' />
              </div>
              <Skeleton className='h-20 w-full' />
            </div>
          )
        )}
      </div>
    </div>
  )
}
