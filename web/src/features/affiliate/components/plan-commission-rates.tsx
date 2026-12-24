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

import { StaticDataTable } from '@/components/data-table'
import { EmptyState } from '@/components/empty-state'
import { Button } from '@/components/ui/button'
import { localizedField } from '@/features/plans'
import { QueryContent, useAdminFormat } from '@/features/subscriptions/admin-ui'
import { useAdminPlans } from '@/features/subscriptions/hooks/use-admin-plans'

/** The commission rate of every plan; each is edited with its plan. */
export function PlanCommissionRates() {
  const { t } = useTranslation()
  const format = useAdminFormat()
  const query = useAdminPlans()
  return (
    <QueryContent query={query} className='space-y-4'>
      {(plans) => (
        <>
          <p className='text-muted-foreground text-sm'>
            {t(
              'Share of each new purchase, renewal and upgrade that goes to the inviter. VIP orders pay no commission.'
            )}
          </p>
          <StaticDataTable
            data={plans}
            getRowKey={({ plan }) => plan.id}
            emptyContent={<EmptyState title={t('No subscription plans yet')} />}
            columns={[
              {
                id: 'level',
                header: t('Level'),
                cell: ({ plan }) => format.number(plan.level_rank),
              },
              {
                id: 'plan',
                header: t('Plan'),
                cell: ({ plan }) =>
                  localizedField(plan, 'title', format.language),
              },
              {
                id: 'rate',
                header: t('Commission ratio'),
                className: 'text-end',
                cellClassName: 'text-end tabular-nums',
                cell: ({ plan }) =>
                  format.share((plan.commission_ratio ?? 0) / 100),
              },
              {
                id: 'actions',
                header: t('Actions'),
                className: 'text-end',
                cellClassName: 'text-end',
                cell: ({ plan }) => (
                  <Button
                    size='sm'
                    variant='outline'
                    render={
                      <Link to='/subscriptions' search={{ plan: plan.id }} />
                    }
                  >
                    {t('Edit')}
                  </Button>
                ),
              },
            ]}
          />
        </>
      )}
    </QueryContent>
  )
}
