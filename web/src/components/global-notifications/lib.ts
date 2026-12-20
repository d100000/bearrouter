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
export type GlobalNotificationType =
  | 'default'
  | 'ongoing'
  | 'success'
  | 'warning'
  | 'error'

export type GlobalNotificationDisplay = 'banner' | 'popup'

export type GlobalNotification = {
  id: number
  title?: string
  content: string
  type: GlobalNotificationType
  display: GlobalNotificationDisplay
  startAt?: string
  endAt?: string
}

const TYPES = new Set(['default', 'ongoing', 'success', 'warning', 'error'])

/** Read the notification list from a settings value or a status payload. */
export function parseGlobalNotifications(raw: unknown): GlobalNotification[] {
  let list: unknown = raw
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw || '[]')
    } catch {
      return []
    }
  }
  if (!Array.isArray(list)) return []
  const notifications: GlobalNotification[] = []
  for (const [index, item] of list.entries()) {
    if (!item || typeof item !== 'object') continue
    const entry = item as Record<string, unknown>
    if (typeof entry.content !== 'string' || !entry.content.trim()) continue
    notifications.push({
      id: typeof entry.id === 'number' ? entry.id : index + 1,
      title: typeof entry.title === 'string' ? entry.title : undefined,
      content: entry.content,
      type: TYPES.has(entry.type as string)
        ? (entry.type as GlobalNotificationType)
        : 'default',
      display: entry.display === 'popup' ? 'popup' : 'banner',
      startAt: typeof entry.startAt === 'string' ? entry.startAt : undefined,
      endAt: typeof entry.endAt === 'string' ? entry.endAt : undefined,
    })
  }
  return notifications
}

function timeOf(value: string | undefined): number | null {
  if (!value) return null
  const time = new Date(value).getTime()
  return Number.isNaN(time) ? null : time
}

/** A notification shows from its start time until its end time. */
export function isGlobalNotificationActive(
  notification: GlobalNotification,
  now: number
): boolean {
  const start = timeOf(notification.startAt)
  const end = timeOf(notification.endAt)
  return (start === null || start <= now) && (end === null || end > now)
}

/**
 * The key a dismissal is stored under. It covers what the reader saw, so an
 * edited notification is shown again.
 */
export function globalNotificationKey(
  notification: GlobalNotification
): string {
  return JSON.stringify([
    notification.id,
    notification.title ?? '',
    notification.content,
    notification.type,
    notification.display,
  ])
}
