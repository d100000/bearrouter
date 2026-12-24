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
import {
  Activity,
  Box,
  Boxes,
  ChartLine,
  CircleDollarSign,
  ClipboardList,
  CreditCard,
  Crown,
  FileText,
  FlaskConical,
  Gem,
  Gift,
  HandCoins,
  HeartPulse,
  Key,
  LayoutDashboard,
  ListTodo,
  MessageSquare,
  PlugZap,
  Radio,
  ServerCog,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Ticket,
  User,
  UserCheck,
  Users,
  Wallet,
  Workflow,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { SidebarBadges, SidebarData } from '@/components/layout/types'
import { ROLE } from '@/lib/roles'

/**
 * Root navigation groups for the application sidebar.
 *
 * These are shown when the URL does not match any nested sidebar view
 * registered in `layout/lib/sidebar-view-registry.ts`.
 */
export function useSidebarData(badges: SidebarBadges = {}): SidebarData {
  const { t } = useTranslation()

  return {
    navGroups: [
      {
        id: 'supply',
        title: t('Supply'),
        items: [
          { title: t('Supplier Workspace'), url: '/supplier', icon: Radio },
        ],
      },
      {
        id: 'channel-viewer',
        title: t('Channels'),
        items: [{ title: t('Channel Viewer'), url: '/channels', icon: Radio }],
      },
      {
        id: 'general',
        title: t('General'),
        items: [
          {
            title: t('Overview'),
            url: '/dashboard',
            activeUrls: ['/dashboard/overview'],
            icon: Activity,
          },
          {
            title: t('Dashboard'),
            url: '/dashboard/models',
            icon: LayoutDashboard,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('API Keys'),
            url: '/keys',
            icon: Key,
          },
          {
            title: t('Subscription'),
            url: '/subscription',
            icon: Gem,
          },
          {
            title: t('Wallet'),
            url: '/wallet',
            icon: Wallet,
          },
        ],
      },
      {
        id: 'tools',
        title: t('Tools'),
        items: [
          {
            title: t('Model Square'),
            url: '/pricing',
            icon: Boxes,
          },
          {
            title: t('Playground'),
            url: '/playground',
            icon: FlaskConical,
          },
          {
            title: t('Chat'),
            icon: MessageSquare,
            type: 'chat-presets',
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Usage Logs'),
            url: '/usage-logs',
            activeUrls: ['/usage-logs/common'],
            icon: FileText,
          },
          {
            title: t('Audit Logs'),
            url: '/usage-logs/audit',
            icon: ClipboardList,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Task Logs'),
            url: '/usage-logs/task',
            activeUrls: ['/usage-logs/drawing'],
            configUrls: ['/usage-logs/drawing', '/usage-logs/task'],
            icon: ListTodo,
            requiredRole: ROLE.ADMIN,
          },
        ],
      },
      {
        id: 'personal',
        title: t('Account'),
        items: [
          {
            title: t('Referral'),
            url: '/referral',
            icon: Gift,
          },
          {
            title: t('Profile'),
            url: '/profile',
            icon: User,
          },
          {
            title: t('Security & Access'),
            url: '/security',
            icon: ShieldCheck,
            // Everybody else reaches it from the user menu.
            requiredRole: ROLE.SUPPLIER,
          },
        ],
      },
      {
        id: 'operations',
        title: t('Business'),
        items: [
          {
            title: t('Subscribers'),
            url: '/subscribers',
            icon: UserCheck,
          },
          {
            title: t('Cost board'),
            url: '/subscription-cost',
            icon: CircleDollarSign,
          },
          {
            title: t('Subscription analytics'),
            url: '/subscription-analytics',
            icon: ChartLine,
          },
          {
            title: t('VIP levels'),
            url: '/vip-admin',
            icon: Crown,
          },
          {
            title: t('Inspection'),
            url: '/inspection',
            icon: Stethoscope,
          },
        ],
      },
      {
        id: 'admin',
        title: t('Admin'),
        items: [
          {
            title: t('Channel Suppliers'),
            url: '/suppliers',
            icon: Users,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Error analysis'),
            url: '/error-analysis',
            icon: HeartPulse,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Sign-in Cooldowns'),
            url: '/auth-cooldown',
            icon: ShieldAlert,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Scheduling Center'),
            url: '/scheduling',
            configUrls: ['/channels'],
            icon: Activity,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Channels'),
            url: '/channels',
            icon: Radio,
          },
          {
            title: t('Channel Overview'),
            url: '/channel-overview',
            icon: LayoutDashboard,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Model reliability'),
            url: '/dashboard/reliability',
            icon: HeartPulse,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Models'),
            url: '/models/metadata',
            icon: Box,
          },
          {
            title: t('Users'),
            url: '/users',
            icon: Users,
          },
          {
            title: t('Commission Management'),
            url: '/affiliate',
            icon: HandCoins,
            requiredRole: ROLE.ADMIN,
          },
          {
            title: t('Redemption Codes'),
            url: '/redemption-codes',
            icon: Ticket,
          },
          {
            title: t('Plan management'),
            url: '/subscriptions',
            icon: CreditCard,
          },
          {
            title: t('System Info'),
            url: '/system-info',
            icon: ServerCog,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Plugins'),
            url: '/task-plugins',
            icon: PlugZap,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('Request processing'),
            url: '/request-processing',
            icon: Workflow,
            requiredRole: ROLE.SUPER_ADMIN,
          },
          {
            title: t('System Settings'),
            url: '/system-settings/site',
            activeUrls: ['/system-settings'],
            icon: Settings,
            requiredRole: ROLE.SUPER_ADMIN,
            // Model pricing lives in System Settings.
            badge: badges.modelPricing,
          },
        ],
      },
    ],
  }
}
