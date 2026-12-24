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
import { lazy } from 'react'

import { createSectionRegistry } from '../utils/section-registry'
import type { RequestPolicySettings } from './defaults'

// Loaded with the page: routes and the sidebar read this file for the section
// names alone.
const ChannelFundingSection = lazy(async () => ({
  default: (await import('./channel-funding-section')).ChannelFundingSection,
}))
const ChannelHealthSection = lazy(async () => ({
  default: (await import('./channel-health-section')).ChannelHealthSection,
}))
const RoutingPolicySection = lazy(async () => ({
  default: (await import('./routing-section')).RoutingPolicySection,
}))

const POLICY_SECTIONS = [
  {
    id: 'routing',
    titleKey: 'Sessions and retries',
    build: () => <RoutingPolicySection />,
  },
  {
    id: 'health',
    titleKey: 'Channel health',
    build: (settings: RequestPolicySettings) => (
      <ChannelHealthSection defaultValues={settings} />
    ),
  },
  {
    id: 'funding',
    titleKey: 'Channel funding monitoring',
    build: (settings: RequestPolicySettings) => (
      <ChannelFundingSection defaultValues={settings} />
    ),
  },
] as const

export type PolicySectionId = (typeof POLICY_SECTIONS)[number]['id']
const registry = createSectionRegistry<PolicySectionId, RequestPolicySettings>({
  sections: POLICY_SECTIONS,
  defaultSection: 'routing',
  basePath: '/system-settings/request-policies',
  urlStyle: 'path',
})
export const POLICY_SECTION_IDS = registry.sectionIds
export const getPolicySectionNavItems = registry.getSectionNavItems
export const getPolicySectionContent = registry.getSectionContent
export const getPolicySectionMeta = registry.getSectionMeta
