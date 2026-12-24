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
import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { Dialog } from '@/components/dialog'
import { Button } from '@/components/ui/button'

import { useApiAddress } from '../hooks/use-api-address'
import type { CreatedApiKey } from '../lib/created-key'
import { ApiKeyCreateForm } from './api-key-create-form'
import { CopyField } from './copy-field'

type ApiKeyCreateDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated?: () => void
}

type DialogOpenChange = NonNullable<
  ComponentProps<typeof Dialog>['onOpenChange']
>

/**
 * Creates a key and shows it in the same dialog. A stray click on the overlay
 * or Esc must not lose a key someone is copying, so only the buttons close it.
 */
export function ApiKeyCreateDialog(props: ApiKeyCreateDialogProps) {
  const { t } = useTranslation()
  const [created, setCreated] = useState<CreatedApiKey | null>(null)

  const handleOpenChange: DialogOpenChange = (open, details) => {
    if (details.reason === 'escape-key' || details.reason === 'outside-press') {
      return
    }
    props.onOpenChange(open)
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={(open) => {
        if (!open) setCreated(null)
      }}
      disablePointerDismissal
      title={created ? t('Your new API key') : t('Create API Key')}
      contentClassName='sm:max-w-140'
    >
      {created ? (
        <CreatedKey
          created={created}
          onClose={() => props.onOpenChange(false)}
        />
      ) : (
        <ApiKeyCreateForm
          onCreated={(result) => {
            setCreated(result)
            props.onCreated?.()
          }}
        />
      )}
    </Dialog>
  )
}

function CreatedKey(props: { created: CreatedApiKey; onClose: () => void }) {
  const { t } = useTranslation()
  const address = useApiAddress()
  const { secret } = props.created

  return (
    <div className='flex flex-col gap-6'>
      {secret ? (
        <CopyField
          label={t('API Key')}
          value={secret}
          copyLabel={t('Copy key')}
        />
      ) : (
        <p className='text-warning text-sm' role='alert'>
          {t(
            'The key was created but could not be shown here. Copy it from the list.'
          )}
        </p>
      )}
      <CopyField
        label={t('API address')}
        value={address}
        copyLabel={t('Copy API address')}
      />
      <p className='text-muted-foreground text-xs'>
        {t(
          'Put both into your client. You can copy the key again at any time.'
        )}
      </p>
      <div className='flex flex-wrap justify-end gap-3'>
        <Button variant='ghost' onClick={props.onClose}>
          {t('Close')}
        </Button>
        {secret && (
          <CopyButton value={secret} variant='default' size='default'>
            {t('Copy key')}
          </CopyButton>
        )}
      </div>
    </div>
  )
}
