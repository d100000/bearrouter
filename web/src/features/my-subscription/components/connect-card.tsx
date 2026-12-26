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
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { CopyField } from '@/features/keys/components/copy-field'
import { CreateKeyButton } from '@/features/keys/components/create-key-button'
import { useApiAddress } from '@/features/keys/hooks/use-api-address'
import { useDefaultKey } from '@/features/keys/hooks/use-default-key'
import { PlanPass, type PlanPeriod, type PublicPlan } from '@/features/plans'

/** Long enough to recognise the card that was just bought. */
const TURN_AFTER_MS = 700

/** The bought card, which turns over to show how to connect a client. */
export function ConnectCard(props: {
  item: PublicPlan
  period: PlanPeriod
  toneClassName: string
}) {
  const { t } = useTranslation()
  const address = useApiAddress()
  const { query, copying } = useDefaultKey()
  const [isTurned, setIsTurned] = useState(false)
  const apiKey = query.data

  useEffect(() => {
    const timer = window.setTimeout(() => setIsTurned(true), TURN_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [])

  return (
    <PlanPass
      item={props.item}
      period={props.period}
      toneClassName={props.toneClassName}
      isTurned={isTurned}
      back={
        <>
          <CopyField
            label={t('API address')}
            value={address}
            copyLabel={t('Copy API address')}
          />
          <div className='flex flex-wrap items-end justify-between gap-3'>
            <div className='flex min-w-0 flex-col gap-1.5'>
              <span className='type-label'>{t('API Key')}</span>
              <code className='font-mono text-sm break-all'>
                {apiKey ? `sk-${apiKey.key}` : '–'}
              </code>
            </div>
            {apiKey && (
              <Button
                variant='outline'
                size='sm'
                disabled={copying.isPending}
                onClick={() => copying.mutate(apiKey.id)}
              >
                {t('Copy key')}
              </Button>
            )}
            {!apiKey && !query.isPending && (
              <CreateKeyButton variant='outline' size='sm' />
            )}
          </div>
        </>
      }
    />
  )
}
