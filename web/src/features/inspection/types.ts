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
export const INSPECTION_SCOPES = [
  'errors',
  'subscriptions',
  'accounts',
  'abuse',
  'channels',
] as const
export type InspectionScope = (typeof INSPECTION_SCOPES)[number]

export type InspectionConfig = {
  enabled: boolean
  /** 0 without a channel; the report then comes from rules only. */
  channel_id: number
  model: string
  /** `HH:mm` in the site's time zone. */
  run_at: string
  window_hours: number
  /** Number of reports to keep. */
  retention: number
  /** BCP-47 tag of the report's language. */
  language: string
  scopes: InspectionScope[] | null
}

export type InspectionChannel = {
  id: number
  name: string
  models: string[] | null
}

export type InspectionConfigResponse = InspectionConfig & {
  channels: InspectionChannel[] | null
}

export type InspectionReport = {
  id: number
  status: 'running' | 'succeeded' | 'failed'
  level: 'ok' | 'warning' | 'critical'
  started_at: number
  finished_at: number
  window_start: number
  window_end: number
  trigger: 'schedule' | 'manual'
  /** Empty for a report that rules wrote. */
  model: string
  finding_count: number
  summary: string
  error: string
  size_bytes: number
  /** Quota units the report itself used. */
  quota: number
}

export type InspectionFinding = {
  scope: InspectionScope
  level: 'critical' | 'warning' | 'info'
  title: string
  detail: string
  metric: string
  action: string
  /** Path inside this site; may be empty. */
  link: string
}

export type InspectionReportDetail = InspectionReport & {
  findings: InspectionFinding[] | null
}

export type InspectionReportPage = {
  page: number
  page_size: number
  total: number
  items: InspectionReport[] | null
}
