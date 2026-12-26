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
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { CopyField } from '@/features/keys/components/copy-field'
import { CreateKeyButton } from '@/features/keys/components/create-key-button'
import { useApiAddress } from '@/features/keys/hooks/use-api-address'
import { Section } from '@/features/my-subscription/components/stat'

/** Connecting one more app, without leaving the overview. */
export function KeyAccess() {
  const { t } = useTranslation()
  return (
    <Section
      title={t('Connect another app')}
      description={t(
        'Create a key for it, then enter the key and this address in the app.'
      )}
    >
      <div className='flex flex-wrap items-end justify-between gap-6'>
        <CopyField
          label={t('API address')}
          value={useApiAddress()}
          copyLabel={t('Copy API address')}
        />
        <div className='flex flex-wrap gap-3'>
          <Button
            variant='ghost'
            nativeButton={false}
            render={<Link to='/keys' />}
          >
            {t('Manage Keys')}
          </Button>
          <CreateKeyButton variant='outline' />
        </div>
      </div>
    </Section>
  )
}
