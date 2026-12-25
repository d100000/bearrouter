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
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import type { BalanceUsage } from '../types'
import { BalanceUsageControls } from './balance-usage-controls'
import { Section } from './stat'

/** Other pages link here to let someone switch pay-as-you-go on. */
export const BALANCE_USAGE_ANCHOR = 'balance-usage'

export function BalanceUsageSection(props: { usage: BalanceUsage }) {
  const { t } = useTranslation()

  // The block only exists once the overview has loaded, too late for the
  // browser to follow the link by itself.
  useEffect(() => {
    if (window.location.hash !== `#${BALANCE_USAGE_ANCHOR}`) return
    document.getElementById(BALANCE_USAGE_ANCHOR)?.scrollIntoView()
  }, [])

  return (
    <Section
      id={BALANCE_USAGE_ANCHOR}
      title={t('Balance usage')}
      description={t(
        'When your subscription quota is used up, or a model is not included in your plan, requests continue on a pay-as-you-go basis from your balance.'
      )}
    >
      <BalanceUsageControls usage={props.usage} />
    </Section>
  )
}
