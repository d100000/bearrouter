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
import { useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { MY_SUBSCRIPTION_KEY } from '@/features/my-subscription/api'

import { DEFAULT_KEY_QUERY_KEY } from '../lib/default-key'
import { ApiKeyCreateDialog } from './api-key-create-dialog'

/** Creates a key in place, wherever a user needs one. */
export function CreateKeyButton(props: {
  variant?: ComponentProps<typeof Button>['variant']
  size?: ComponentProps<typeof Button>['size']
  /** Called when the dialog that showed the new key closes. */
  onDone?: () => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [hasCreated, setHasCreated] = useState(false)

  const handleOpenChange = (isOpen: boolean) => {
    setOpen(isOpen)
    if (isOpen || !hasCreated) return
    setHasCreated(false)
    void queryClient.invalidateQueries({ queryKey: MY_SUBSCRIPTION_KEY })
    void queryClient.invalidateQueries({ queryKey: DEFAULT_KEY_QUERY_KEY })
    props.onDone?.()
  }

  return (
    <>
      <Button
        variant={props.variant}
        size={props.size}
        onClick={() => setOpen(true)}
      >
        <Plus aria-hidden='true' />
        {t('Create API Key')}
      </Button>
      <ApiKeyCreateDialog
        open={open}
        onOpenChange={handleOpenChange}
        onCreated={() => setHasCreated(true)}
      />
    </>
  )
}
