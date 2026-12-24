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
import { PlanChooser } from '@/features/my-subscription/components/plan-chooser'
import type { SubscriptionCheckout } from '@/features/my-subscription/hooks/use-subscription-checkout'

/** Step two: a plan, or the balance for those who want to start small. */
export function PlanStep(props: {
  checkout: SubscriptionCheckout
  balance: number
  onPayAsYouGo: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className='flex flex-col gap-6'>
      <PlanChooser checkout={props.checkout} compact />
      <div>
        {props.balance > 0 ? (
          <Button variant='ghost' onClick={props.onPayAsYouGo}>
            {t('Skip and pay as you go with my balance')}
          </Button>
        ) : (
          <Button
            variant='ghost'
            nativeButton={false}
            onClick={props.onPayAsYouGo}
            render={<Link to='/wallet' />}
          >
            {t('Top up first and pay as you go')}
          </Button>
        )}
      </div>
    </div>
  )
}
