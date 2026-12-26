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
import { useTranslation } from 'react-i18next'

import { useStatus } from '@/hooks/use-status'

/** How far back the page can look, unless request logs are kept for good. */
export function LogRetentionNote() {
  const { t } = useTranslation()
  const { status } = useStatus()
  const months = status?.log_retention_months
  if (!months) return null
  return (
    <p className='text-muted-foreground shrink-0 text-sm'>
      {t(
        'Request details are kept for {{count}} months. Older ones are deleted and cannot be restored.',
        { count: months }
      )}
    </p>
  )
}
