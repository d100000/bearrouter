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
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'

import { PublicLayout } from '@/components/layout'
import { Footer } from '@/components/layout/components/footer'
import { useTheme } from '@/context/theme-provider'
import { SORT_OPTIONS } from '@/features/pricing/constants'
import { usePricingData } from '@/features/pricing/hooks/use-pricing-data'
import { sortModels } from '@/features/pricing/lib/filters'
import { useStatus } from '@/hooks/use-status'
import { isLikelyHtml } from '@/lib/content-format'
import { getModuleAccessFromStatus } from '@/lib/nav-modules'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'
import { useEffectsStore } from '@/stores/effects-store'

import {
  Assurance,
  Closing,
  Hero,
  HomePlans,
  ManyKeys,
  ParticleScene,
  PopularModels,
  Saving,
  SetupSteps,
} from './components'
import { useHomePageContent } from './hooks'
import { listVendors, pickPopularModels } from './lib/popular-models'

// Only a home page that the site wrote itself needs Markdown and formulas:
// the standard one does not wait for them.
const RichContent = lazy(() =>
  import('@/components/rich-content').then((module) => ({
    default: module.RichContent,
  }))
)

export function Home() {
  const { i18n, t } = useTranslation()
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const { resolvedTheme } = useTheme()
  const { content, isLoaded, isUrl } = useHomePageContent()

  const syncIframePreferences = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { themeMode: resolvedTheme },
        '*'
      )
      iframeRef.current?.contentWindow?.postMessage(
        { lang: i18n.language },
        '*'
      )
    } catch {
      // Cross-origin frames may reject access while navigating.
    }
  }, [i18n.language, resolvedTheme])

  useEffect(() => {
    if (isUrl) {
      syncIframePreferences()
    }
  }, [isUrl, syncIframePreferences])

  if (!isLoaded) {
    return (
      <PublicLayout showMainContainer={false}>
        {/* As wide as the page that is most likely coming, so the header stays. */}
        <main
          className={cn(
            'flex min-h-screen items-center justify-center',
            !content && 'brand-page'
          )}
        >
          <div className='text-muted-foreground'>{t('Loading...')}</div>
        </main>
      </PublicLayout>
    )
  }

  if (content) {
    if (isUrl) {
      return (
        <PublicLayout showMainContainer={false}>
          {/*
            allow-top-navigation-by-user-activation: the custom home page URL is
            admin-configured (trusted); this lets its target="_top" nav/menu links
            navigate the top-level window on user click. The default sandbox blocks
            this on desktop, while some mobile browsers allow it via allow-popups,
            causing inconsistent behavior. This token only permits user-activated
            top-level navigation and does NOT grant same-origin access.
          */}
          <iframe
            ref={iframeRef}
            src={content}
            className='h-screen w-full border-none'
            title={t('Custom Home Page')}
            sandbox='allow-forms allow-popups allow-popups-to-escape-sandbox allow-scripts allow-top-navigation-by-user-activation'
            onLoad={syncIframePreferences}
          />
        </PublicLayout>
      )
    }

    const contentIsHtml = isLikelyHtml(content)

    if (contentIsHtml) {
      return (
        <PublicLayout showMainContainer={false}>
          <Suspense>
            <RichContent
              mode='html'
              htmlVariant='isolated'
              content={content}
              className='custom-home-content'
            />
          </Suspense>
        </PublicLayout>
      )
    }

    return (
      <PublicLayout>
        <div className='mx-auto max-w-6xl px-4 py-8'>
          <Suspense>
            <RichContent
              mode='markdown'
              content={content}
              className='custom-home-content'
            />
          </Suspense>
        </div>
      </PublicLayout>
    )
  }

  return (
    <PublicLayout showMainContainer={false} lighterHoliday>
      <LandingPage />
      <Footer />
    </PublicLayout>
  )
}

/** Vendors at the end of the route map, and models in the example request. */
const ROUTE_COUNT = 5

/**
 * Eight screens, one thing said on each: what this is, the trouble it ends,
 * how it ends it, what it saves, why it can be trusted, what it costs, how to
 * start, and the way in once more.
 */
function LandingPage() {
  const { status } = useStatus()
  const openingRef = useRef<HTMLDivElement>(null)
  const routesRef = useRef<HTMLDivElement>(null)
  const figureRef = useRef<HTMLParagraphElement>(null)
  const closingRef = useRef<HTMLDivElement>(null)
  const [unsupported, setUnsupported] = useState(false)
  const showPicture = useCallback(() => setUnsupported(true), [])
  // A visitor who turned the effects off gets the page of a browser that
  // cannot draw the blocks: a picture of the bear, and the figure as text.
  const still = useEffectsStore((state) => state.still)
  const withoutBlocks = unsupported || still
  const signedIn = useAuthStore((state) => Boolean(state.auth.user))
  const access = getModuleAccessFromStatus(status, 'pricing')
  const { models, modelOrder, ownSubscription } = usePricingData(
    access.enabled && (signedIn || !access.requireAuth)
  )
  const ordered = useMemo(
    () => sortModels(models, SORT_OPTIONS.RECOMMENDED, modelOrder),
    [modelOrder, models]
  )
  const popularModels = useMemo(
    () => pickPopularModels(ordered, ROUTE_COUNT),
    [ordered]
  )
  const vendors = useMemo(() => listVendors(ordered), [ordered])

  return (
    <main className='brand-page flex flex-col gap-24'>
      {!still && (
        <ParticleScene
          openingRef={openingRef}
          routesRef={routesRef}
          figureRef={figureRef}
          closingRef={closingRef}
          onUnsupported={showPicture}
        />
      )}
      <Hero bearRef={openingRef} bearPicture={withoutBlocks} />
      <ManyKeys />
      <PopularModels
        vendors={vendors.slice(0, ROUTE_COUNT)}
        modelCount={models.length}
        vendorCount={vendors.length}
        ownSubscription={ownSubscription}
        mapRef={routesRef}
      />
      <Saving figureRef={figureRef} figureText={withoutBlocks} />
      <Assurance />
      <HomePlans />
      {/* One model of each vendor: the choice shows their icons. */}
      <SetupSteps
        models={popularModels.slice(0, Math.max(1, vendors.length))}
      />
      <Closing bearRef={closingRef} bearPicture={withoutBlocks} />
    </main>
  )
}
