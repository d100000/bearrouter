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

import { ErrorState } from '@/components/error-state'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { CopyField } from '@/features/keys/components/copy-field'
import { CreateKeyButton } from '@/features/keys/components/create-key-button'
import { useApiAddress } from '@/features/keys/hooks/use-api-address'
import { useDefaultKey } from '@/features/keys/hooks/use-default-key'

/** Step one: take the key made at registration, or make one. */
export function KeyStep(props: { onCopied: () => void }) {
  const { t } = useTranslation()
  const address = useApiAddress()
  const { query: keyQuery, copying } = useDefaultKey(props.onCopied)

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
      <p className='text-muted-foreground max-w-[42rem] text-sm'>
        {apiKey
          ? t(
              'A key is ready for you. Copy it, or create another one for each app you use.'
            )
          : t('You have no API key yet. Create one to connect your client.')}
      </p>
      {apiKey && (
        <div className='flex flex-col gap-1.5'>
          <span className='type-label'>{t('API Key')}</span>
          <code className='font-mono text-sm break-all'>sk-{apiKey.key}</code>
        </div>
      )}
      <CopyField
        label={t('API address')}
        value={address}
        copyLabel={t('Copy API address')}
      />
      <div className='flex flex-wrap gap-3'>
        {apiKey && (
          <Button
            size='lg'
            disabled={copying.isPending}
            onClick={() => copying.mutate(apiKey.id)}
          >
            {t('Copy key')}
          </Button>
        )}
        {/* The dialog shows the new key, so there is nothing left to copy. */}
        <CreateKeyButton
          size='lg'
          variant={apiKey ? 'outline' : 'default'}
          onDone={props.onCopied}
        />
      </div>
    </div>
  )
}
