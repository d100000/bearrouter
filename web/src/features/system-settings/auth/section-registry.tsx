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

import type { AuthSettings } from '../types'
import { createSectionRegistry } from '../utils/section-registry'

// Loaded with the page: routes and the sidebar read this file for the section
// names alone.
const AccessProtectionSection = lazy(async () => ({
  default: (await import('./access-protection-section'))
    .AccessProtectionSection,
}))
const BasicAuthSection = lazy(async () => ({
  default: (await import('./basic-auth-section')).BasicAuthSection,
}))
const BotProtectionSection = lazy(async () => ({
  default: (await import('./bot-protection-section')).BotProtectionSection,
}))
const CustomOAuthSection = lazy(async () => ({
  default: (await import('./custom-oauth/custom-oauth-section'))
    .CustomOAuthSection,
}))
const OAuthSection = lazy(async () => ({
  default: (await import('./oauth-section')).OAuthSection,
}))
const PasskeySection = lazy(async () => ({
  default: (await import('./passkey-section')).PasskeySection,
}))

const AUTH_SECTIONS = [
  {
    id: 'basic-auth',
    titleKey: 'Basic Authentication',
    build: (settings: AuthSettings) => (
      <BasicAuthSection
        defaultValues={{
          PasswordLoginEnabled: settings.PasswordLoginEnabled,
          PasswordRegisterEnabled: settings.PasswordRegisterEnabled,
          EmailVerificationEnabled: settings.EmailVerificationEnabled,
          RegisterEnabled: settings.RegisterEnabled,
          EmailDomainRestrictionEnabled: settings.EmailDomainRestrictionEnabled,
          EmailAliasRestrictionEnabled: settings.EmailAliasRestrictionEnabled,
          EmailDomainWhitelist: settings.EmailDomainWhitelist,
        }}
      />
    ),
  },
  {
    id: 'oauth',
    titleKey: 'OAuth Integrations',
    build: (settings: AuthSettings) => (
      <OAuthSection
        serverAddress={settings.ServerAddress}
        defaultValues={{
          GitHubOAuthEnabled: settings.GitHubOAuthEnabled,
          GitHubClientId: settings.GitHubClientId,
          GitHubClientSecret: settings.GitHubClientSecret,
          'discord.enabled': settings['discord.enabled'],
          'discord.client_id': settings['discord.client_id'],
          'discord.client_secret': settings['discord.client_secret'],
          'oidc.enabled': settings['oidc.enabled'],
          'oidc.display_name': settings['oidc.display_name'],
          'oidc.client_id': settings['oidc.client_id'],
          'oidc.client_secret': settings['oidc.client_secret'],
          'oidc.well_known': settings['oidc.well_known'],
          'oidc.authorization_endpoint':
            settings['oidc.authorization_endpoint'],
          'oidc.token_endpoint': settings['oidc.token_endpoint'],
          'oidc.user_info_endpoint': settings['oidc.user_info_endpoint'],
          TelegramOAuthEnabled: settings.TelegramOAuthEnabled,
          'telegram.client_id': settings['telegram.client_id'],
          'telegram.client_secret': settings['telegram.client_secret'],
          LinuxDOOAuthEnabled: settings.LinuxDOOAuthEnabled,
          LinuxDOClientId: settings.LinuxDOClientId,
          LinuxDOClientSecret: settings.LinuxDOClientSecret,
          LinuxDOMinimumTrustLevel: settings.LinuxDOMinimumTrustLevel,
          WeChatAuthEnabled: settings.WeChatAuthEnabled,
          WeChatServerAddress: settings.WeChatServerAddress,
          WeChatServerToken: settings.WeChatServerToken,
          WeChatAccountQRCodeImageURL: settings.WeChatAccountQRCodeImageURL,
        }}
      />
    ),
  },
  {
    id: 'passkey',
    titleKey: 'Passkey Authentication',
    build: (settings: AuthSettings) => (
      <PasskeySection
        defaultValues={{
          'passkey.enabled': settings['passkey.enabled'],
          'passkey.rp_display_name': settings['passkey.rp_display_name'],
          'passkey.rp_id': settings['passkey.rp_id'],
          'passkey.legacy_rp_ids': settings['passkey.legacy_rp_ids'],
          'passkey.origins': settings['passkey.origins'],
          'passkey.allow_insecure_origin':
            settings['passkey.allow_insecure_origin'],
          'passkey.user_verification': settings['passkey.user_verification'] as
            | 'required'
            | 'preferred'
            | 'discouraged',
          'passkey.attachment_preference':
            settings['passkey.attachment_preference'],
        }}
      />
    ),
  },
  {
    id: 'bot-protection',
    titleKey: 'Bot Protection',
    build: (settings: AuthSettings) => (
      <BotProtectionSection
        defaultValues={{
          TurnstileCheckEnabled: settings.TurnstileCheckEnabled,
          TurnstileSiteKey: settings.TurnstileSiteKey,
          TurnstileSecretKey: settings.TurnstileSecretKey,
          TurnstileHostnames: settings['auth_protection.turnstile_hostnames'],
        }}
      />
    ),
  },
  {
    id: 'access-protection',
    titleKey: 'Sign-in and Sign-up Protection',
    build: (settings: AuthSettings) => (
      <AccessProtectionSection
        defaultValues={{
          'auth_protection.cooldown_enabled':
            settings['auth_protection.cooldown_enabled'],
          'auth_protection.failure_threshold':
            settings['auth_protection.failure_threshold'],
          'auth_protection.first_cooldown_minutes':
            settings['auth_protection.first_cooldown_minutes'],
          'auth_protection.repeat_cooldown_minutes':
            settings['auth_protection.repeat_cooldown_minutes'],
          'auth_protection.register_challenge_enabled':
            settings['auth_protection.register_challenge_enabled'],
          'auth_protection.register_behavior_enabled':
            settings['auth_protection.register_behavior_enabled'],
          'auth_protection.email_recipient_interval':
            settings['auth_protection.email_recipient_interval'],
          'auth_protection.email_recipient_hourly':
            settings['auth_protection.email_recipient_hourly'],
          'auth_protection.email_recipient_daily':
            settings['auth_protection.email_recipient_daily'],
          'auth_protection.email_source_hourly':
            settings['auth_protection.email_source_hourly'],
          'auth_protection.email_source_daily':
            settings['auth_protection.email_source_daily'],
          'auth_protection.email_domain_hourly':
            settings['auth_protection.email_domain_hourly'],
          'auth_protection.email_unused_min_sent':
            settings['auth_protection.email_unused_min_sent'],
          'auth_protection.email_used_min_percent':
            settings['auth_protection.email_used_min_percent'],
          'auth_protection.email_volume_min':
            settings['auth_protection.email_volume_min'],
          'auth_protection.email_volume_multiple':
            settings['auth_protection.email_volume_multiple'],
          'auth_protection.email_escalation_enabled':
            settings['auth_protection.email_escalation_enabled'],
        }}
      />
    ),
  },
  {
    id: 'custom-oauth',
    titleKey: 'Custom OAuth',
    build: (settings: AuthSettings) => (
      <CustomOAuthSection serverAddress={settings.ServerAddress} />
    ),
  },
] as const

export type AuthSectionId = (typeof AUTH_SECTIONS)[number]['id']

const authRegistry = createSectionRegistry<AuthSectionId, AuthSettings>({
  sections: AUTH_SECTIONS,
  defaultSection: 'basic-auth',
  basePath: '/system-settings/auth',
  urlStyle: 'path',
})

export const AUTH_SECTION_IDS = authRegistry.sectionIds
export const AUTH_DEFAULT_SECTION = authRegistry.defaultSection
export const getAuthSectionNavItems = authRegistry.getSectionNavItems
export const getAuthSectionContent = authRegistry.getSectionContent
export const getAuthSectionMeta = authRegistry.getSectionMeta
