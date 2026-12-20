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
import { X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { RichContent } from '@/components/rich-content'
import { Button } from '@/components/ui/button'
import { getAnnouncementColorClass } from '@/lib/colors'
import { cn } from '@/lib/utils'
import { useNotificationStore } from '@/stores/notification-store'

import {
  globalNotificationKey,
  isGlobalNotificationActive,
  parseGlobalNotifications,
} from './lib'

const MAX_BANNERS = 3

type GlobalNotificationListProps = {
  /** The `global_notifications` value of the status payload. */
  items: unknown
  /**
   * False while the list comes from the snapshot of an earlier visit. A popup
   * waits for the current list: it would otherwise open for a notification
   * that has been removed since, and vanish again.
   */
  fresh?: boolean
}

/**
 * Site-wide notifications: banners float above the page and a popup asks to
 * be acknowledged. A dismissed notification stays hidden in this browser
 * until its text changes.
 */
export function GlobalNotificationList(props: GlobalNotificationListProps) {
  const { t } = useTranslation()
  const dismissedKeys = useNotificationStore(
    (state) => state.dismissedGlobalNotificationKeys
  )
  const dismiss = useNotificationStore(
    (state) => state.dismissGlobalNotification
  )
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    // Start and end times take effect without a reload.
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const visible = useMemo(
    () =>
      parseGlobalNotifications(props.items).filter(
        (notification) =>
          isGlobalNotificationActive(notification, now) &&
          !dismissedKeys.includes(globalNotificationKey(notification))
      ),
    [props.items, now, dismissedKeys]
  )
  const popup =
    props.fresh === false
      ? undefined
      : visible.find((notification) => notification.display === 'popup')
  const banners = visible
    .filter((notification) => notification.display === 'banner')
    .slice(0, MAX_BANNERS)

  return (
    <>
      {banners.length > 0 && (
        <div
          role='region'
          aria-label={t('Site notifications')}
          // In the corner on wide screens: a centred banner would sit on the
          // submit button of the sign-in and sign-up forms.
          className='pointer-events-none fixed inset-x-0 bottom-4 z-50 flex flex-col items-center gap-2 px-4 sm:items-end'
        >
          {banners.map((notification) => (
            <div
              key={globalNotificationKey(notification)}
              role='status'
              className='bg-background pointer-events-auto flex w-full max-w-2xl items-start gap-3 rounded-lg border p-3 shadow-lg sm:max-w-sm'
            >
              <span
                aria-hidden='true'
                className={cn(
                  'mt-1.5 inline-block size-2 shrink-0 rounded-full',
                  getAnnouncementColorClass(notification.type)
                )}
              />
              {/* A long notification scrolls inside its card, so that the
                  stack stays on screen and every card keeps its close button. */}
              <div className='max-h-[min(8rem,20dvh)] min-w-0 flex-1 space-y-1 overflow-y-auto'>
                {notification.title ? (
                  <p className='text-sm font-medium break-words'>
                    {notification.title}
                  </p>
                ) : null}
                <RichContent
                  content={notification.content}
                  className='text-sm break-words'
                />
              </div>
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='size-7 shrink-0'
                aria-label={t('Dismiss notification')}
                onClick={() => dismiss(globalNotificationKey(notification))}
              >
                <X className='size-4' aria-hidden='true' />
              </Button>
            </div>
          ))}
        </div>
      )}
      {popup ? (
        <Dialog
          // A dialog of its own for each notification: the focus must not
          // stay on "Got it" for the next one.
          key={globalNotificationKey(popup)}
          open
          onOpenChange={(open) => {
            if (!open) dismiss(globalNotificationKey(popup))
          }}
          title={popup.title || t('Site notification')}
          contentClassName='max-w-lg'
          contentHeight='auto'
          footer={
            <Button
              type='button'
              onClick={() => dismiss(globalNotificationKey(popup))}
            >
              {t('Got it')}
            </Button>
          }
        >
          <RichContent
            content={popup.content}
            className='text-sm break-words'
          />
        </Dialog>
      ) : null}
    </>
  )
}
