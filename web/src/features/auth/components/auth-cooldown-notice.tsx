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
import { Clock } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'

import { formatCooldown } from '../lib/auth-cooldown'

/** Shown while this network is refused after repeated failures. */
export function AuthCooldownNotice(props: {
  flow: 'login' | 'register' | 'check'
  remaining: number
}) {
  const { t } = useTranslation()
  if (props.remaining <= 0) return null
  const titles = {
    login: t('Too many failed sign-in attempts from your network.'),
    register: t('Too many failed sign-up attempts from your network.'),
    check: t('Too many failed verification attempts from your network.'),
  }
  return (
    <Alert variant='destructive'>
      <Clock aria-hidden='true' />
      <AlertTitle>{titles[props.flow]}</AlertTitle>
      {/* A live countdown would be read out every second. */}
      <AlertDescription aria-live='off' className='tabular-nums'>
        {t('Try again in {{time}}', { time: formatCooldown(props.remaining) })}
      </AlertDescription>
    </Alert>
  )
}
