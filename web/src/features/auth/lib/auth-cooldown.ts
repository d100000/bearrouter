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
/** Seconds the server asks this network to wait, or 0. */
export function readAuthCooldownSeconds(response: unknown): number {
  if (typeof response !== 'object' || response === null) return 0
  const { code, cooldown_seconds: seconds } = response as {
    code?: unknown
    cooldown_seconds?: unknown
  }
  if (code !== 'auth_cooldown' || typeof seconds !== 'number') return 0
  return seconds > 0 ? Math.ceil(seconds) : 0
}

/** 75 → "1:15", 10800 → "3:00:00". */
export function formatCooldown(seconds: number): string {
  const total = Math.max(0, Math.ceil(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const rest = String(total % 60).padStart(2, '0')
  if (hours === 0) return `${minutes}:${rest}`
  return `${hours}:${String(minutes).padStart(2, '0')}:${rest}`
}

/** Seconds until the same address can get another email, or 0. */
export function readEmailWaitSeconds(response: unknown): number {
  if (typeof response !== 'object' || response === null) return 0
  const { code, retry_after: seconds } = response as {
    code?: unknown
    retry_after?: unknown
  }
  if (code !== 'email_recipient_wait' || typeof seconds !== 'number') return 0
  return seconds > 0 ? Math.ceil(seconds) : 0
}
