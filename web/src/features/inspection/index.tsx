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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import { OptionTabs } from '@/features/subscriptions/admin-ui'

import { InspectionReports } from './components/inspection-reports'
import { InspectionSettings } from './components/inspection-settings'
import { RunInspectionButton } from './components/run-inspection-button'

type InspectionTab = 'reports' | 'settings'

export function Inspection() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<InspectionTab>('reports')
  // The list keeps looking for the new report for a moment after a start.
  const [startedAt, setStartedAt] = useState(0)

  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('Inspection')}</SectionPageLayout.Title>
      <SectionPageLayout.Actions>
        <RunInspectionButton
          onStarted={() => {
            setStartedAt(Date.now())
            setTab('reports')
          }}
        />
      </SectionPageLayout.Actions>
      <SectionPageLayout.Content>
        <div className='space-y-6 pb-10'>
          <OptionTabs<InspectionTab>
            aria-label={t('Inspection')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'reports', label: t('Reports') },
              { value: 'settings', label: t('Settings') },
            ]}
          />
          {tab === 'reports' ? (
            <InspectionReports startedAt={startedAt} />
          ) : (
            <InspectionSettings />
          )}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
