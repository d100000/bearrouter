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
import { useQuery } from '@tanstack/react-query'
import { Coins, HandCoins, UserPlus, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { StatCard } from '@/features/dashboard/components/ui/stat-card'
import { toIntlLocale } from '@/i18n/languages'
import { formatNumber, formatQuota } from '@/lib/format'

import { getAffiliateTotals } from '../api'

/** Site-wide invitation and commission figures. */
export function AffiliateTotalsCards() {
  const { t, i18n } = useTranslation()
  const locale = toIntlLocale(i18n.resolvedLanguage || i18n.language)
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['affiliate-board', 'totals'],
    queryFn: getAffiliateTotals,
  })
  const totals = query.data
  const cards = [
    {
      title: t('Inviters'),
      icon: Users,
      value: formatNumber(totals?.inviters, locale),
      description: t('Accounts with at least one invitee'),
    },
    {
      title: t('Invited accounts'),
      icon: UserPlus,
      value: formatNumber(totals?.invitees, locale),
    },
    {
      title: t('Invitee spending'),
      icon: Coins,
      value: formatQuota(totals?.invitee_consumed ?? 0),
      description: t('Counted for inviter levels'),
    },
    {
      title: t('Commission paid'),
      icon: HandCoins,
      value: formatQuota(totals?.commission_total ?? 0),
    },
  ]
  return (
    <section
      aria-label={t('Commission totals')}
      className='grid min-w-0 grid-cols-2 gap-3 xl:grid-cols-4'
    >
      {cards.map((card) => (
        <div key={card.title} className='min-w-0 rounded-lg border p-3'>
          <StatCard
            {...card}
            density='compact'
            loading={query.isPending}
            error={query.isError}
          />
        </div>
      ))}
    </section>
  )
}
