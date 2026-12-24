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
import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { SectionPageLayout } from '@/components/layout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { OptionTabs } from '@/features/subscriptions/admin-ui'
import { useAffiliateCommission } from '@/features/wallet/hooks/use-affiliate-commission'
import { ROLE } from '@/lib/roles'
import { useAuthStore } from '@/stores/auth-store'

import type { InviterFilter, InviterSort } from './api'
import { AffiliateTotalsCards } from './components/affiliate-totals'
import { InvitersTable } from './components/inviters-table'
import { PlanCommissionRates } from './components/plan-commission-rates'
import { SubscriptionCommissions } from './components/subscription-commissions'

type BoardTab = 'inviters' | 'orders' | 'plans'

/** Admin board of the inviters, what their invitees spent and the commission they earned. */
export function AffiliateBoard() {
  const { t } = useTranslation()
  const role = useAuthStore((state) => state.auth.user?.role)
  const [tab, setTab] = useState<BoardTab>('inviters')
  return (
    <SectionPageLayout>
      <SectionPageLayout.Title>
        {t('Commission Management')}
      </SectionPageLayout.Title>
      {/* Only the root user can open the system settings. */}
      {role === ROLE.SUPER_ADMIN ? (
        <SectionPageLayout.Actions>
          <Button
            variant='outline'
            size='sm'
            render={
              <Link
                to='/system-settings/billing/$section'
                params={{ section: 'commission' }}
              />
            }
          >
            {t('Commission rules')}
          </Button>
        </SectionPageLayout.Actions>
      ) : null}
      <SectionPageLayout.Content>
        <div className='min-w-0 space-y-6'>
          <OptionTabs<BoardTab>
            aria-label={t('Commission Management')}
            value={tab}
            onChange={setTab}
            options={[
              { value: 'inviters', label: t('Inviters') },
              { value: 'orders', label: t('Subscription commissions') },
              { value: 'plans', label: t('Rates by plan') },
            ]}
          />
          {tab === 'inviters' ? <InvitersTab /> : null}
          {tab === 'orders' ? <SubscriptionCommissions /> : null}
          {tab === 'plans' ? <PlanCommissionRates /> : null}
        </div>
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}

/** Who invited accounts, what those spent and what the inviter earned. */
function InvitersTab() {
  const { t } = useTranslation()
  const commission = useAffiliateCommission()
  const [keyword, setKeyword] = useState('')
  const [filter, setFilter] = useState<InviterFilter>({
    keyword: '',
    sort: 'commission',
    page: 1,
  })
  const setPage = useCallback(
    (page: number) => setFilter((current) => ({ ...current, page })),
    []
  )
  return (
    <div className='min-w-0 space-y-5'>
      <p className='text-muted-foreground text-sm'>
        {t(
          'Inviters earn a share of what the accounts they invited spend. Set one inviter’s level or ratio here; the default ratio, the levels and the upgrade thresholds are set under System Settings, Billing & Payment.'
        )}
      </p>
      {commission.data?.enabled === false ? (
        <Alert>
          <AlertDescription>
            {t(
              'The commission is switched off, so inviters are not being paid.'
            )}
          </AlertDescription>
        </Alert>
      ) : null}
      <AffiliateTotalsCards />
      <form
        className='flex flex-wrap items-end gap-3 rounded-lg border p-3'
        onSubmit={(event) => {
          event.preventDefault()
          setFilter((current) => ({
            ...current,
            keyword: keyword.trim(),
            page: 1,
          }))
        }}
      >
        <div className='w-full min-w-0 space-y-1.5 sm:w-72'>
          <Label htmlFor='affiliate-keyword'>{t('User')}</Label>
          <Input
            id='affiliate-keyword'
            value={keyword}
            maxLength={64}
            onChange={(event) => setKeyword(event.target.value)}
            placeholder={t('Username, display name or user ID')}
          />
        </div>
        <div className='w-full space-y-1.5 sm:w-auto'>
          <Label htmlFor='affiliate-sort'>{t('Sort by')}</Label>
          <NativeSelect
            id='affiliate-sort'
            value={filter.sort}
            onChange={(event) => {
              const sort = event.target.value as InviterSort
              setFilter((current) => ({ ...current, sort, page: 1 }))
            }}
          >
            <NativeSelectOption value='commission'>
              {t('Commission earned')}
            </NativeSelectOption>
            <NativeSelectOption value='consumed'>
              {t('Invitee spending')}
            </NativeSelectOption>
            <NativeSelectOption value='invites'>
              {t('Invitees')}
            </NativeSelectOption>
          </NativeSelect>
        </div>
        <Button type='submit' size='sm'>
          {t('Search')}
        </Button>
      </form>
      <InvitersTable filter={filter} onPage={setPage} />
    </div>
  )
}
