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
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import {
  ADMIN_PLANS_QUERY_KEY,
  SUBSCRIPTION_MODELS_QUERY_KEY,
} from '@/features/subscriptions/hooks/use-admin-plans'
import { handleServerError } from '@/lib/handle-server-error'

import { runSubscriberAction, SUBSCRIBERS_QUERY_KEY } from '../api'
import type { SubscriberActionBody } from '../types'

/** Run one admin action and refresh everything that counts subscriptions. */
export function useSubscriberAction(onDone: () => void) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (variables: { userId: number; body: SubscriberActionBody }) =>
      runSubscriberAction(variables.userId, variables.body),
    onSuccess: (_result, { body }) => {
      const messages: Record<SubscriberActionBody['action'], string> = {
        grant: t('Subscription granted'),
        extend: t('Subscription extended'),
        reset: t('Quota windows reset'),
        stop: t('Subscription stopped'),
      }
      toast.success(messages[body.action])
      void queryClient.invalidateQueries({ queryKey: SUBSCRIBERS_QUERY_KEY })
      void queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_QUERY_KEY })
      void queryClient.invalidateQueries({
        queryKey: SUBSCRIPTION_MODELS_QUERY_KEY,
      })
      onDone()
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })
}
