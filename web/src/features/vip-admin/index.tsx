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

import { VipProductForm } from './components/vip-product-form'
import { VipUsers } from './components/vip-users'

type VipTab = 'product' | 'users'

export function VipAdmin() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<VipTab>('product')
  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>{t('VIP management')}</SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <div className='space-y-6 pb-10'>
          <OptionTabs<VipTab>
            aria-label={t('VIP management')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'product', label: t('Product') },
              { value: 'users', label: t('VIP users') },
            ]}
          />
          {tab === 'product' ? <VipProductForm /> : <VipUsers />}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
