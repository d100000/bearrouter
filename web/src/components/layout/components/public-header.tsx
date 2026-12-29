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
import { Link, useNavigate, useRouterState } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { EffectsSwitcher } from '@/components/effects-switcher'
import { LanguageSwitcher } from '@/components/language-switcher'
import { NotificationPopover } from '@/components/notification-popover'
import { ProfileDropdown } from '@/components/profile-dropdown'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { HolidayGreeting } from '@/features/holiday'
import { SystemUpdateAction } from '@/features/system-update/system-update-action'
import { useNotifications } from '@/hooks/use-notifications'
import { useStatus } from '@/hooks/use-status'
import { useSystemConfig } from '@/hooks/use-system-config'
import { useTopNavLinks } from '@/hooks/use-top-nav-links'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

import { defaultTopNavLinks } from '../config/top-nav.config'
import type { TopNavLink } from '../types'
import { HeaderLogo } from './header-logo'

const AUTH_PROMPT_SECONDS = 5

/** Pages with a filled button of their own: a view shows one at most. */
const PAGES_WITH_MAIN_BUTTON = new Set(['/', '/plans'])

type AuthPromptTarget = {
  title: string
  href: string
}

export interface PublicHeaderProps {
  navLinks?: TopNavLink[]
  mobileLinks?: TopNavLink[]
  navContent?: React.ReactNode
  showLanguageSwitcher?: boolean
  logo?: React.ReactNode
  siteName?: string
  homeUrl?: string
  leftContent?: React.ReactNode
  rightContent?: React.ReactNode
  showNavigation?: boolean
  showAuthButtons?: boolean
  showNotifications?: boolean
  className?: string
}

export function PublicHeader(props: PublicHeaderProps) {
  const {
    navLinks = defaultTopNavLinks,
    showLanguageSwitcher = true,
    logo: customLogo,
    siteName: customSiteName,
    homeUrl = '/',
    showAuthButtons = true,
    showNotifications = true,
  } = props

  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const linkRowRef = useRef<HTMLDivElement>(null)
  const linkListRef = useRef<HTMLDivElement>(null)
  // The links are as wide as their language makes them. Where they do not fit
  // beside the rest of the bar, the menu button takes their place.
  const [linksCollapsed, setLinksCollapsed] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [authPromptTarget, setAuthPromptTarget] =
    useState<AuthPromptTarget | null>(null)
  const [authPromptSecondsLeft, setAuthPromptSecondsLeft] =
    useState(AUTH_PROMPT_SECONDS)
  const { auth } = useAuthStore()
  const {
    systemName,
    logo: systemLogo,
    loading,
    logoLoaded,
  } = useSystemConfig()
  const dynamicLinks = useTopNavLinks()
  const notifications = useNotifications()
  const { status } = useStatus()
  const routerState = useRouterState()
  const pathname = routerState.location.pathname

  const user = auth.user
  const isAuthenticated = !!user
  const displaySiteName = customSiteName || systemName
  const links = dynamicLinks.length > 0 ? dynamicLinks : navLinks

  let logoContent: ReactNode = (
    <HeaderLogo
      src={systemLogo}
      loading={loading}
      logoLoaded={logoLoaded}
      className='size-full object-contain'
    />
  )
  if (customLogo) logoContent = customLogo
  if (loading) logoContent = <Skeleton className='size-full rounded-xs' />

  // Where registration is closed, signing in is the only way to start.
  const canRegister = status?.register_enabled !== false
  const mainButtonVariant = PAGES_WITH_MAIN_BUTTON.has(pathname)
    ? 'outline'
    : 'default'

  let authContent = (
    <>
      {canRegister && (
        <Link
          to='/sign-in'
          className='text-muted-foreground hover:text-foreground shrink-0 px-2 py-3 text-sm font-semibold transition-colors'
        >
          {t('Sign in')}
        </Link>
      )}
      <Button
        variant={mainButtonVariant}
        className='font-semibold'
        render={<Link to={canRegister ? '/sign-up' : '/sign-in'} />}
      >
        {canRegister ? t('Get started') : t('Sign in')}
      </Button>
    </>
  )
  if (isAuthenticated) {
    authContent = (
      <>
        <ProfileDropdown />
        <Button
          variant={mainButtonVariant}
          className='font-semibold'
          render={<Link to='/dashboard' />}
        >
          {t('Go to console')}
        </Button>
      </>
    )
  }
  if (loading) authContent = <Skeleton className='h-9 w-24 rounded-full' />

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const language = i18n.resolvedLanguage || i18n.language
  useEffect(() => {
    const row = linkRowRef.current
    const list = linkListRef.current
    if (!row || !list) return

    const measure = () =>
      setLinksCollapsed(list.offsetWidth > row.clientWidth + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(row)
    observer.observe(list)
    return () => observer.disconnect()
  }, [language, links.length])

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileOpen])

  useEffect(() => {
    if (!authPromptTarget) return

    const intervalId = window.setInterval(() => {
      setAuthPromptSecondsLeft((seconds) => Math.max(seconds - 1, 0))
    }, 1000)

    const timeoutId = window.setTimeout(() => {
      const redirect = authPromptTarget.href
      setAuthPromptTarget(null)
      navigate({ to: '/sign-in', search: { redirect } })
    }, AUTH_PROMPT_SECONDS * 1000)

    return () => {
      window.clearInterval(intervalId)
      window.clearTimeout(timeoutId)
    }
  }, [authPromptTarget, navigate])

  const closeAuthPrompt = useCallback(() => {
    setAuthPromptTarget(null)
    setAuthPromptSecondsLeft(AUTH_PROMPT_SECONDS)
  }, [])

  const navigateToSignIn = useCallback(() => {
    const redirect = authPromptTarget?.href || '/'
    setAuthPromptTarget(null)
    navigate({ to: '/sign-in', search: { redirect } })
  }, [authPromptTarget?.href, navigate])

  const handleNavLinkClick = useCallback(
    (
      event: React.MouseEvent<HTMLAnchorElement>,
      link: TopNavLink,
      closeMobile = false
    ) => {
      if (link.disabled) {
        event.preventDefault()
        return
      }

      if (link.requiresAuth) {
        event.preventDefault()
        if (closeMobile) {
          setMobileOpen(false)
        }
        setAuthPromptSecondsLeft(AUTH_PROMPT_SECONDS)
        setAuthPromptTarget({
          title: t(link.title),
          href: link.href,
        })
        return
      }

      if (closeMobile) {
        setMobileOpen(false)
      }
    },
    [t]
  )

  return (
    <>
      <header
        className={cn(
          'fixed inset-x-0 top-0 z-50 transition-colors duration-200',
          (scrolled || mobileOpen) && 'bg-background'
        )}
      >
        <div className='mx-auto max-w-(--public-width) px-4 md:px-9'>
          <nav className='flex h-(--public-header-height) items-center justify-between gap-6 lg:gap-4'>
            {/* Logo */}
            <div className='@container/system-brand flex min-w-0 flex-1 items-center gap-1 lg:min-w-48 lg:flex-none'>
              <Link to={homeUrl} className='flex min-w-0 items-center gap-3'>
                <div className='flex size-7 shrink-0 items-center justify-center'>
                  {logoContent}
                </div>
                <span className='flex min-w-0 flex-col'>
                  <span
                    className='max-w-48 truncate text-lg tracking-[-0.02em]'
                    title={displaySiteName}
                  >
                    {loading ? (
                      <Skeleton className='h-4 w-16' />
                    ) : (
                      displaySiteName
                    )}
                  </span>
                  <HolidayGreeting className='-mt-0.5' />
                </span>
              </Link>
              <SystemUpdateAction presentation='version' />
            </div>

            {/* Desktop nav. A row that does not fit keeps its place, unseen,
                so that it is measured again when the bar gets wider. */}
            <div
              ref={linkRowRef}
              inert={linksCollapsed}
              className={cn(
                'hidden min-w-0 flex-1 overflow-hidden lg:block',
                linksCollapsed && 'invisible'
              )}
            >
              <div
                ref={linkListRef}
                className='ms-auto flex w-max items-center gap-5 px-1'
              >
                {links.map((link) => {
                  const isActive = pathname === link.href
                  if (link.external) {
                    return (
                      <a
                        key={`${link.title}:${link.href}`}
                        href={link.href}
                        title={t(link.title)}
                        target='_blank'
                        rel='noopener noreferrer'
                        aria-disabled={link.disabled}
                        tabIndex={link.disabled ? -1 : undefined}
                        onClick={(event) => handleNavLinkClick(event, link)}
                        className={cn(
                          'text-muted-foreground hover:text-foreground shrink-0 py-3 text-xs font-medium whitespace-nowrap transition-colors',
                          link.disabled && 'pointer-events-none opacity-50'
                        )}
                      >
                        {t(link.title)}
                      </a>
                    )
                  }
                  return (
                    <Link
                      key={`${link.title}:${link.href}`}
                      to={link.href}
                      title={t(link.title)}
                      disabled={link.disabled}
                      onClick={(event) => handleNavLinkClick(event, link)}
                      className={cn(
                        'shrink-0 py-3 text-xs font-medium whitespace-nowrap transition-colors',
                        isActive
                          ? 'text-foreground'
                          : 'text-muted-foreground hover:text-foreground',
                        link.disabled && 'pointer-events-none opacity-50'
                      )}
                    >
                      {t(link.title)}
                    </Link>
                  )
                })}
              </div>
            </div>

            <div className='hidden shrink-0 items-center gap-2 lg:flex'>
              {showNotifications && (
                <NotificationPopover
                  open={notifications.popoverOpen}
                  onOpenChange={notifications.setPopoverOpen}
                  unreadCount={notifications.unreadCount}
                  activeTab={notifications.activeTab}
                  onTabChange={notifications.setActiveTab}
                  notice={notifications.notice}
                  announcements={notifications.announcements}
                  loading={notifications.loading}
                />
              )}
              <EffectsSwitcher />
              {showLanguageSwitcher && <LanguageSwitcher />}
              {showAuthButtons && authContent}
            </div>

            {/* Mobile: compact actions + hamburger. On a wide bar whose links
                do not fit, only the hamburger: the rest is already there. */}
            <div
              className={cn(
                'flex shrink-0 items-center gap-2',
                !linksCollapsed && 'lg:hidden'
              )}
            >
              {showAuthButtons && !loading && isAuthenticated && (
                <span className='contents lg:hidden'>
                  <ProfileDropdown />
                </span>
              )}
              <Button
                type='button'
                variant='ghost'
                size='icon'
                className='size-11'
                aria-expanded={mobileOpen}
                onClick={() => setMobileOpen((v) => !v)}
                aria-label={t('Toggle navigation menu')}
              >
                <div className='relative size-4'>
                  <span
                    className={cn(
                      'absolute inset-x-0 block h-[1.5px] origin-center rounded-full bg-current transition-[top,rotate,transform,opacity] duration-200',
                      mobileOpen ? 'top-[7px] rotate-45' : 'top-[3px]'
                    )}
                  />
                  <span
                    className={cn(
                      'absolute inset-x-0 top-[7px] block h-[1.5px] rounded-full bg-current transition-[top,rotate,transform,opacity] duration-200',
                      mobileOpen ? 'scale-x-0 opacity-0' : 'opacity-100'
                    )}
                  />
                  <span
                    className={cn(
                      'absolute inset-x-0 block h-[1.5px] origin-center rounded-full bg-current transition-[top,rotate,transform,opacity] duration-200',
                      mobileOpen ? 'top-[7px] -rotate-45' : 'top-[11px]'
                    )}
                  />
                </div>
              </Button>
            </div>
          </nav>
        </div>
      </header>

      {/* Mobile full-screen overlay */}
      <div
        inert={!mobileOpen}
        className={cn(
          'bg-background fixed inset-0 z-40 overflow-y-auto transition-opacity duration-200',
          !linksCollapsed && 'lg:hidden',
          mobileOpen
            ? 'pointer-events-auto opacity-100'
            : 'pointer-events-none opacity-0'
        )}
      >
        <div className='flex min-h-full flex-col justify-between gap-9 px-4 pt-[calc(var(--public-header-height)+1.5rem)] pb-9'>
          <nav className='flex flex-col gap-1'>
            {links.map((link) => {
              const isActive = pathname === link.href
              const linkClassName = cn(
                'type-heading-xs flex min-h-12 items-center py-2 transition-colors',
                isActive ? 'text-foreground' : 'text-muted-foreground',
                link.disabled && 'pointer-events-none opacity-50'
              )
              if (link.external) {
                return (
                  <a
                    key={`${link.title}:${link.href}`}
                    href={link.href}
                    target='_blank'
                    rel='noopener noreferrer'
                    aria-disabled={link.disabled}
                    tabIndex={link.disabled ? -1 : undefined}
                    onClick={(event) => handleNavLinkClick(event, link, true)}
                    className={linkClassName}
                  >
                    {t(link.title)}
                  </a>
                )
              }
              return (
                <Link
                  key={`${link.title}:${link.href}`}
                  to={link.href}
                  disabled={link.disabled}
                  onClick={(event) => handleNavLinkClick(event, link, true)}
                  className={linkClassName}
                >
                  {t(link.title)}
                </Link>
              )
            })}
          </nav>

          <div className='flex flex-col gap-4'>
            <div className='-ms-2 flex items-center gap-2'>
              {showLanguageSwitcher && <LanguageSwitcher />}
              <EffectsSwitcher />
            </div>
            {showAuthButtons && (
              <Button
                size='lg'
                onClick={() => setMobileOpen(false)}
                render={
                  <Link to={isAuthenticated ? '/dashboard' : '/sign-in'} />
                }
              >
                {isAuthenticated ? t('Go to console') : t('Sign in')}
              </Button>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={!!authPromptTarget}
        onOpenChange={(open) => {
          if (!open) {
            closeAuthPrompt()
          }
        }}
        title={t('Sign in required')}
        description={t('Please sign in to view {{module}}.', {
          module: authPromptTarget?.title || '',
        })}
        contentClassName='sm:max-w-md'
        contentHeight='auto'
        footer={
          <>
            <Button variant='outline' onClick={closeAuthPrompt}>
              {t('Cancel')}
            </Button>
            <Button onClick={navigateToSignIn}>{t('Sign in now')}</Button>
          </>
        }
      >
        <div className='text-muted-foreground text-sm'>
          {t('Redirecting to sign in in {{seconds}} seconds.', {
            seconds: authPromptSecondsLeft,
          })}
        </div>
      </Dialog>
    </>
  )
}
