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
/**
 * What the visitor is about to do. Cloudflare signs it into the token, and
 * the server accepts a token only for the action it was issued for.
 */
export type TurnstileAction =
  | 'login'
  | 'signup'
  | 'signup_email'
  | 'password_reset'
  | 'email_binding'
  | 'notification_email'
  | 'checkin'

/** The token travels in a header: a URL would end up in access logs. */
export function turnstileHeaders(token?: string): Record<string, string> {
  return token ? { 'X-Turnstile-Token': token } : {}
}
