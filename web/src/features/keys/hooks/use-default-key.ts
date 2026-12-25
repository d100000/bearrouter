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
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'

import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { handleServerError } from '@/lib/handle-server-error'

import { fetchFullKey } from '../lib/created-key'
import { defaultKeyQueryOptions } from '../lib/default-key'

/** The user's first key, shown masked; the full one only goes to the clipboard. */
export function useDefaultKey(onCopied?: () => void) {
  const { t } = useTranslation()
  const { copyToClipboard } = useCopyToClipboard()
  const query = useQuery(defaultKeyQueryOptions)
  const copying = useMutation({
    mutationFn: fetchFullKey,
    onSuccess: async (secret) => {
      if (await copyToClipboard(secret)) onCopied?.()
    },
    onError: (error) =>
      handleServerError(error, t('The key could not be loaded')),
  })

  return { query, copying }
}
