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
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { ErrorState } from '@/components/error-state'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Section,
  Stat,
  StatRow,
} from '@/features/my-subscription/components/stat'
import { useDisplayLocale } from '@/features/my-subscription/hooks/use-display-locale'
import { formatQuotaAsMoney } from '@/features/plans'
import { AffiliateCommissionSummary } from '@/features/wallet/components/affiliate-commission-summary'
import { TransferDialog } from '@/features/wallet/components/dialogs/transfer-dialog'
import { useAffiliate, useTopupInfo } from '@/features/wallet/hooks'
import { useAffiliateCommission } from '@/features/wallet/hooks/use-affiliate-commission'
import { formatNumber } from '@/lib/format'

import { referralAccountQueryOptions } from './api'
import { CommissionList } from './components/commission-list'
import { PlanRates } from './components/plan-rates'

export function Referral() {
  const { t } = useTranslation()
  const { locale } = useDisplayLocale()
  const queryClient = useQueryClient()
  const [transferOpen, setTransferOpen] = useState(false)
  const account = useQuery(referralAccountQueryOptions)
  const commission = useAffiliateCommission().data
  const affiliate = useAffiliate()
  const { topupInfo } = useTopupInfo()
  const canTransfer = topupInfo?.payment_compliance_confirmed !== false

  const pending = account.data?.aff_quota ?? 0
  // The invited accounts themselves; aff_count only counts the invitations
  // that paid the fixed inviter reward.
  const invites = commission?.invite_count ?? account.data?.aff_count ?? 0

  const transfer = async (quota: number) => {
    const success = await affiliate.transferQuota(quota)
    if (success) await queryClient.invalidateQueries({ queryKey: ['referral'] })
    return success
  }

  return (
    <>
      <SectionPageLayout>
        <SectionPageLayout.Title>{t('Referral')}</SectionPageLayout.Title>
        <SectionPageLayout.Content>
          <div className='mx-auto flex w-full max-w-320 flex-col gap-15 pb-9'>
            <Section
              title={t('Invite people, earn commission')}
              description={t(
                'Share your link. You earn a share of what the people who sign up with it pay, and can move it to your balance at any time.'
              )}
            >
              <div className='flex max-w-2xl flex-col gap-1.5'>
                <Label htmlFor='referral-link'>{t('Your invite link')}</Label>
                {affiliate.loading ? (
                  <Skeleton className='h-12 w-full' />
                ) : (
                  <div className='flex flex-wrap gap-3'>
                    <Input
                      id='referral-link'
                      readOnly
                      value={affiliate.affiliateLink}
                      className='min-w-0 flex-1 font-mono text-sm'
                    />
                    <CopyButton
                      value={affiliate.affiliateLink}
                      variant='default'
                      size='lg'
                      aria-label={t('Copy referral link')}
                    >
                      {t('Copy link')}
                    </CopyButton>
                  </div>
                )}
              </div>
            </Section>

            {account.isPending && <Skeleton className='h-24 w-full' />}
            {account.isError && (
              <ErrorState
                className='min-h-40'
                title={t('Your rewards could not be loaded')}
                onRetry={() => void account.refetch()}
              />
            )}
            {account.data && (
              <div className='flex flex-col gap-6'>
                <StatRow>
                  <Stat
                    label={t('Available to transfer')}
                    value={formatQuotaAsMoney(pending, { locale })}
                    hint={
                      <Button
                        variant='outline'
                        size='sm'
                        className='mt-1.5'
                        disabled={pending <= 0 || !canTransfer}
                        onClick={() => setTransferOpen(true)}
                      >
                        {t('Transfer to Balance')}
                      </Button>
                    }
                  />
                  <Stat
                    label={t('Total Earned')}
                    value={formatQuotaAsMoney(account.data.aff_history_quota, {
                      locale,
                    })}
                  />
                  <Stat
                    label={t('Invites')}
                    value={formatNumber(invites, locale)}
                  />
                </StatRow>
                {!canTransfer && (
                  <p className='text-muted-foreground text-xs'>
                    {t(
                      'Referral reward transfer is disabled until the administrator confirms compliance terms.'
                    )}
                  </p>
                )}
                {commission?.enabled && (
                  <AffiliateCommissionSummary
                    commission={commission}
                    invites={invites}
                  />
                )}
              </div>
            )}

            <Section
              title={t('Commission on subscriptions')}
              description={t(
                'Your share of every subscription payment an invited person makes, by plan.'
              )}
            >
              <PlanRates />
            </Section>
            <Section title={t('Subscription commissions')}>
              <CommissionList />
            </Section>
          </div>
        </SectionPageLayout.Content>
      </SectionPageLayout>

      <TransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        onConfirm={transfer}
        availableQuota={pending}
        transferring={affiliate.transferring}
      />
    </>
  )
}
