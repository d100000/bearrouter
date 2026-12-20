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

import { StatusBadge } from '@/components/status-badge'
import { USER_STATUS } from '@/features/users/constants'

interface AccountCellProps {
  account: {
    id: number
    username: string
    display_name: string
    status: number
  }
}

/** Username with the user ID, the display name and a mark for a disabled account. */
export function AccountCell(props: AccountCellProps) {
  const { t } = useTranslation()
  const account = props.account
  const named =
    account.display_name !== '' && account.display_name !== account.username
  return (
    <div className='min-w-0 space-y-0.5'>
      <div className='flex items-center gap-1.5'>
        <span className='truncate text-sm font-medium'>{account.username}</span>
        {account.status === USER_STATUS.ENABLED ? null : (
          <StatusBadge
            variant='neutral'
            copyable={false}
            label={t('Disabled')}
          />
        )}
      </div>
      <div className='text-muted-foreground truncate text-xs'>
        #{account.id}
        {named ? ` · ${account.display_name}` : ''}
      </div>
    </div>
  )
}
