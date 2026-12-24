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
import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { getUserGroups } from '@/lib/api'
import {
  requireServerSuccess,
  translateServerText,
} from '@/lib/server-error-message'

import { getTokenAutoGroups } from '../api'
import type { ApiKeyGroupOption } from '../components/api-key-group-combobox'
import { DEFAULT_MAX_AUTO_GROUPS } from '../lib'

export type ApiKeyGroups = {
  groups: ApiKeyGroupOption[]
  /** The groups a key can try in Auto mode. */
  availableAutoGroupNames: string[]
  globalAutoGroupOptions: ApiKeyGroupOption[]
  maxAutoGroups: number
  hasAuto: boolean
  isReady: boolean
}

/** The routing groups the signed-in account can give a key. */
export function useApiKeyGroups(enabled: boolean): ApiKeyGroups {
  const { t } = useTranslation()
  const groupsQuery = useQuery({
    queryKey: ['user-groups'],
    queryFn: async () => requireServerSuccess(await getUserGroups()),
    enabled,
    staleTime: 0,
  })
  const autoGroupsQuery = useQuery({
    queryKey: ['token-auto-groups'],
    queryFn: async () => requireServerSuccess(await getTokenAutoGroups()),
    enabled,
    staleTime: 0,
  })

  const groups = useMemo<ApiKeyGroupOption[]>(
    () =>
      Object.entries(groupsQuery.data?.data || {}).map(([key, info]) => ({
        value: key,
        label: key,
        desc: info.desc ? translateServerText(t, info.desc) : key,
        ratio: info.ratio,
      })),
    [groupsQuery.data, t]
  )
  const availableAutoGroupNames = useMemo(
    () => groups.filter((group) => group.value !== 'auto').map((g) => g.value),
    [groups]
  )
  const globalAutoGroupOptions = useMemo(() => {
    const groupsByValue = new Map(groups.map((group) => [group.value, group]))
    return (autoGroupsQuery.data?.data?.groups || []).flatMap((name) => {
      const option = name === 'auto' ? undefined : groupsByValue.get(name)
      return option ? [option] : []
    })
  }, [autoGroupsQuery.data, groups])
  const maxCount = Number(autoGroupsQuery.data?.data?.max_count)

  return {
    groups,
    availableAutoGroupNames,
    globalAutoGroupOptions,
    maxAutoGroups:
      Number.isInteger(maxCount) && maxCount > 0
        ? maxCount
        : DEFAULT_MAX_AUTO_GROUPS,
    hasAuto: groups.some((group) => group.value === 'auto'),
    isReady:
      groupsQuery.isFetched &&
      !groupsQuery.isFetching &&
      autoGroupsQuery.isFetched &&
      !autoGroupsQuery.isFetching,
  }
}
