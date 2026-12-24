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
import { getRouteApi, Link } from '@tanstack/react-router'
import { ArrowLeft, Maximize2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { SectionPageLayout } from '@/components/layout'
import { Button } from '@/components/ui/button'

import { GrantSubscriptionDialog } from './components/grant-subscription-dialog'
import { SubscriberDetail } from './components/subscriber-detail'
import { SubscribersTable } from './components/subscribers-table'
import type { Subscriber } from './types'

const detailRoute = getRouteApi('/_authenticated/subscribers/$userId')

export function Subscribers() {
  const { t } = useTranslation()
  const [selected, setSelected] = useState<Subscriber | null>(null)
  const [granting, setGranting] = useState(false)

  return (
    <>
      <SectionPageLayout fixedContent>
        <SectionPageLayout.Title>{t('Subscribers')}</SectionPageLayout.Title>
        <SectionPageLayout.Actions>
          <Button size='sm' onClick={() => setGranting(true)}>
            {t('Grant subscription')}
          </Button>
        </SectionPageLayout.Actions>
        <SectionPageLayout.Content>
          <SubscribersTable onOpen={setSelected} />
        </SectionPageLayout.Content>
      </SectionPageLayout>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null)
        }}
        title={selected?.username ?? t('Subscriber')}
        contentClassName='sm:max-w-280'
      >
        {selected ? (
          <div className='space-y-6'>
            <Button
              variant='outline'
              size='sm'
              render={
                <Link
                  to='/subscribers/$userId'
                  params={{ userId: String(selected.user_id) }}
                />
              }
            >
              <Maximize2 aria-hidden='true' />
              {t('Open as page')}
            </Button>
            <SubscriberDetail
              userId={selected.user_id}
              username={selected.username}
            />
          </div>
        ) : null}
      </Dialog>
      {granting ? (
        <GrantSubscriptionDialog onClose={() => setGranting(false)} />
      ) : null}
    </>
  )
}

export function SubscriberPage() {
  const { t } = useTranslation()
  const { userId } = detailRoute.useParams()
  return (
    <SectionPageLayout>
      <SectionPageLayout.Breadcrumb>
        <Link
          to='/subscribers'
          className='text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 text-sm'
        >
          <ArrowLeft aria-hidden='true' className='size-4' />
          {t('Subscribers')}
        </Link>
      </SectionPageLayout.Breadcrumb>
      <SectionPageLayout.Title>
        {t('Subscriber #{{id}}', { id: userId })}
      </SectionPageLayout.Title>
      <SectionPageLayout.Content>
        <SubscriberDetail userId={Number(userId)} />
      </SectionPageLayout.Content>
    </SectionPageLayout>
  )
}
