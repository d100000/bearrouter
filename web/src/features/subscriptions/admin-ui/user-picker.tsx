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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { searchUsers } from '@/features/users/api'
import { useDebounce } from '@/hooks'
import { requireServerSuccess } from '@/lib/server-error-message'

export type PickedUser = { id: number; username: string }

/** Find one account by name, email or ID, for an action on a user not in the list. */
export function UserPicker(props: {
  id: string
  value: PickedUser | null
  onChange: (user: PickedUser | null) => void
}) {
  const { t } = useTranslation()
  const [keyword, setKeyword] = useState('')
  const search = useDebounce(keyword.trim(), 400)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['users', 'picker', search],
    queryFn: async () =>
      requireServerSuccess(
        await searchUsers({ keyword: search, p: 1, page_size: 6 })
      ).data?.items ?? [],
    enabled: search !== '' && props.value === null,
  })

  if (props.value) {
    return (
      <div className='space-y-1.5'>
        <Label>{t('User')}</Label>
        <div className='flex items-center justify-between gap-3 text-sm'>
          <span className='min-w-0 truncate'>
            {props.value.username}
            <span className='text-muted-foreground ms-2'>
              #{props.value.id}
            </span>
          </span>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => props.onChange(null)}
          >
            {t('Change')}
          </Button>
        </div>
      </div>
    )
  }

  let status: string | null = null
  if (search !== '') {
    if (query.isError) status = t('Could not load the data')
    else if (query.data?.length === 0) status = t('No Users Found')
    else if (!query.data) status = t('Loading...')
  }

  return (
    <div className='space-y-1.5'>
      <Label htmlFor={props.id}>{t('User')}</Label>
      <Input
        id={props.id}
        value={keyword}
        autoComplete='off'
        placeholder={t('Username, email or user ID')}
        onChange={(event) => setKeyword(event.target.value)}
      />
      {status ? (
        <p role='status' className='text-muted-foreground text-xs'>
          {status}
        </p>
      ) : null}
      {query.data?.length ? (
        <ul className='divide-border divide-y'>
          {query.data.map((user) => (
            <li key={user.id}>
              <Button
                type='button'
                variant='ghost'
                className='w-full justify-between'
                onClick={() => props.onChange(user)}
              >
                <span className='truncate'>{user.username}</span>
                <span className='text-muted-foreground'>#{user.id}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}
