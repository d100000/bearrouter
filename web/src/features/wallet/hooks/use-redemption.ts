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
import { useQueryClient } from '@tanstack/react-query'
import i18next from 'i18next'
import { useState, useCallback } from 'react'
import { toast } from 'sonner'

import { getSelf } from '@/lib/api'
import { formatQuota } from '@/lib/format'
import { handleServerError } from '@/lib/handle-server-error'

import { redeemTopupCode } from '../api'

// ============================================================================
// Redemption Hook
// ============================================================================

export function useRedemption() {
  const queryClient = useQueryClient()
  const [redeeming, setRedeeming] = useState(false)

  const redeemCode = useCallback(
    async (code: string): Promise<boolean> => {
      if (!code || code.trim() === '') {
        toast.error(i18next.t('Please enter a redemption code'))
        return false
      }

      try {
        setRedeeming(true)
        const response = await redeemTopupCode({ key: code })

        // A subscription code adds nothing to the balance: `data` is 0.
        if (response.success && (response.data || response.subscription)) {
          toast.success(
            response.subscription
              ? i18next.t('Your {{plan}} subscription is active', {
                  plan: response.subscription.plan_title,
                })
              : i18next.t('Redemption successful! Added: {{quota}}', {
                  quota: formatQuota(response.data ?? 0),
                })
          )
          await Promise.all([
            getSelf(),
            queryClient.invalidateQueries({ queryKey: ['my-subscription'] }),
            // It also tells which models the new plan covers.
            queryClient.invalidateQueries({ queryKey: ['pricing'] }),
          ])
          return true
        }

        handleServerError(response, i18next.t('Redemption failed'))
        return false
      } catch (_error) {
        handleServerError(_error, i18next.t('Redemption failed'))
        return false
      } finally {
        setRedeeming(false)
      }
    },
    [queryClient]
  )

  return {
    redeeming,
    redeemCode,
  }
}
