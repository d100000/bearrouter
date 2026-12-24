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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ApiKeyCreateDialog } from '@/features/keys/components/api-key-create-dialog'
import { CopyField } from '@/features/keys/components/copy-field'
import { useApiAddress } from '@/features/keys/hooks/use-api-address'
import { fetchFullKey } from '@/features/keys/lib/created-key'
import { MY_SUBSCRIPTION_KEY } from '@/features/my-subscription/api'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { handleServerError } from '@/lib/handle-server-error'

import {
  DEFAULT_KEY_QUERY_KEY,
  defaultKeyQueryOptions,
} from '../../lib/default-key'

/** Step one: take the key made at registration, or make one. */
export function KeyStep(props: { onCopied: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const address = useApiAddress()
  const { copyToClipboard } = useCopyToClipboard()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [hasCreated, setHasCreated] = useState(false)
  const keyQuery = useQuery(defaultKeyQueryOptions)
  const copying = useMutation({
    mutationFn: fetchFullKey,
    onSuccess: async (secret) => {
      if (await copyToClipboard(secret)) props.onCopied()
    },
    onError: (error) =>
      handleServerError(error, t('The key could not be loaded')),
  })

  const handleDialogChange = (open: boolean) => {
    setDialogOpen(open)
    if (open || !hasCreated) return
    // The dialog showed the key, so there is nothing left to copy here.
    props.onCopied()
    void queryClient.invalidateQueries({ queryKey: MY_SUBSCRIPTION_KEY })
    void queryClient.invalidateQueries({ queryKey: DEFAULT_KEY_QUERY_KEY })
  }

  if (keyQuery.isPending) return <Skeleton className='h-28 w-full max-w-md' />
  if (keyQuery.isError) {
    return (
      <ErrorState
        className='min-h-40'
        title={t('The key could not be loaded')}
        onRetry={() => void keyQuery.refetch()}
      />
    )
  }

  const apiKey = keyQuery.data
  return (
    <div className='flex flex-col gap-6'>
      {apiKey ? (
        <div className='flex flex-col gap-1.5'>
          <span className='type-label'>{t('API Key')}</span>
          <code className='font-mono text-sm break-all'>sk-{apiKey.key}</code>
        </div>
      ) : (
        <p className='text-muted-foreground text-sm'>
          {t('You have no API key yet. Create one to connect your client.')}
        </p>
      )}
      <CopyField
        label={t('API address')}
        value={address}
        copyLabel={t('Copy API address')}
      />
      <div>
        {apiKey ? (
          <Button
            size='lg'
            disabled={copying.isPending}
            onClick={() => copying.mutate(apiKey.id)}
          >
            {t('Copy key')}
          </Button>
        ) : (
          <Button size='lg' onClick={() => setDialogOpen(true)}>
            {t('Create key')}
          </Button>
        )}
      </div>
      <ApiKeyCreateDialog
        open={dialogOpen}
        onOpenChange={handleDialogChange}
        onCreated={() => setHasCreated(true)}
      />
    </div>
  )
}
