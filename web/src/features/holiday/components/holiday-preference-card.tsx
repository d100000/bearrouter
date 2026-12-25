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
import { PartyPopper } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { TitledCard } from '@/components/ui/titled-card'
import { useStatus } from '@/hooks/use-status'
import { useHolidayStore } from '@/stores/holiday-store'

const SWITCH_ID = 'holiday-decoration'

/** Lets one person do without the decoration, in this browser. */
export function HolidayPreferenceCard() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const { hidden, setHidden } = useHolidayStore()
  if (!status?.holiday) return null
  return (
    <TitledCard
      title={t('Holiday decoration')}
      description={t('Snow, petals and lights on the pages around holidays')}
      icon={<PartyPopper className='h-4 w-4' />}
      iconTone='chart-4'
      disableHoverEffect
    >
      <div className='flex items-center justify-between gap-4'>
        <div className='space-y-1'>
          <Label htmlFor={SWITCH_ID}>{t('Show holiday decoration')}</Label>
          <p className='text-muted-foreground text-xs sm:text-sm'>
            {t('This choice stays in this browser.')}
          </p>
        </div>
        <Switch
          id={SWITCH_ID}
          checked={!hidden}
          onCheckedChange={(checked) => setHidden(!checked)}
        />
      </div>
    </TitledCard>
  )
}
