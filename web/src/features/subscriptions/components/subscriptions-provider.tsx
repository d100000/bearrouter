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
import { useQuery, useQueryClient } from '@tanstack/react-query'
import React, { useState } from 'react'

import { publicPlansQueryOptions } from '@/features/plans/api'
import { getTopupInfo } from '@/features/wallet/api'
import useDialogState from '@/hooks/use-dialog'
import { requireServerSuccess } from '@/lib/server-error-message'

import {
  ADMIN_PLANS_QUERY_KEY,
  SUBSCRIPTION_MODELS_QUERY_KEY,
} from '../hooks/use-admin-plans'
import type { AdminPlanRecord, SubscriptionsDialogType } from '../types'

type SubscriptionsContextType = {
  open: SubscriptionsDialogType | null
  setOpen: (str: SubscriptionsDialogType | null) => void
  currentRow: AdminPlanRecord | null
  setCurrentRow: React.Dispatch<React.SetStateAction<AdminPlanRecord | null>>
  triggerRefresh: () => void
  complianceConfirmed: boolean
}

const SubscriptionsContext =
  React.createContext<SubscriptionsContextType | null>(null)

export function SubscriptionsProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [open, setOpen] = useDialogState<SubscriptionsDialogType>(null)
  const [currentRow, setCurrentRow] = useState<AdminPlanRecord | null>(null)
  const queryClient = useQueryClient()
  // The site options are for the root user only; plans are for every admin.
  const { data } = useQuery({
    queryKey: ['topup-info'],
    queryFn: async () => requireServerSuccess(await getTopupInfo()),
  })
  const complianceConfirmed = data?.data?.payment_compliance_confirmed === true

  // A plan decides which models it offers, so the model tab changes with it,
  // and so do the public pages an administrator checks next.
  const triggerRefresh = () => {
    void queryClient.invalidateQueries({ queryKey: ADMIN_PLANS_QUERY_KEY })
    void queryClient.invalidateQueries({
      queryKey: SUBSCRIPTION_MODELS_QUERY_KEY,
    })
    void queryClient.invalidateQueries({
      queryKey: publicPlansQueryOptions.queryKey,
    })
    void queryClient.invalidateQueries({ queryKey: ['pricing'] })
  }

  return (
    <SubscriptionsContext
      value={{
        open,
        setOpen,
        currentRow,
        setCurrentRow,
        triggerRefresh,
        complianceConfirmed,
      }}
    >
      {children}
    </SubscriptionsContext>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useSubscriptions = () => {
  const ctx = React.useContext(SubscriptionsContext)
  if (!ctx) {
    throw new Error(
      'useSubscriptions has to be used within <SubscriptionsProvider>'
    )
  }
  return ctx
}
