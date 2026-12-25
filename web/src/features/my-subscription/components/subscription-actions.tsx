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
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'

import type { SubscriptionCheckout } from '../hooks/use-subscription-checkout'
import type { MySubscription } from '../types'

export function SubscriptionActions(props: {
  subscription: MySubscription
  checkout: SubscriptionCheckout
  /** The page itself offers the upgrade, so no second button is needed. */
  isUpgradeShown: boolean
}) {
  const { t } = useTranslation()
  const { subscription, checkout } = props
  const canConvert = (subscription.convert_periods ?? []).length > 0

  return (
    <>
      {canConvert && (
        <Button variant='ghost' onClick={() => checkout.openConvert()}>
          {t('Switch to a longer period')}
        </Button>
      )}
      {subscription.can_renew && (
        <Button
          variant={subscription.can_upgrade ? 'ghost' : 'default'}
          onClick={() => checkout.openRenew()}
        >
          {t('Renew')}
        </Button>
      )}
      {subscription.can_upgrade && !props.isUpgradeShown && (
        <Button onClick={() => checkout.openUpgrade()}>{t('Upgrade')}</Button>
      )}
    </>
  )
}
