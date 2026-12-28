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
import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { Alert, AlertDescription } from '@/components/ui/alert'
import type { TurnstileAction } from '@/lib/turnstile'

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: Record<string, unknown>) => string
      remove: (widgetId: string) => void
    }
  }
}

/** A script that takes longer than this is treated as blocked. */
const LOAD_TIMEOUT_MS = 5000

interface TurnstileProps {
  siteKey: string
  action: TurnstileAction
  onVerify: (token: string) => void
  onExpire?: () => void
  /** The widget did not load or reported an error. It may still recover. */
  onFail?: () => void
  className?: string
}

export function Turnstile({
  siteKey,
  action,
  onVerify,
  onExpire,
  onFail,
  className,
}: TurnstileProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!siteKey) return
    let widgetId: string | undefined
    let script: HTMLScriptElement | null = null
    let timeout: number | undefined
    const scriptFailed = () => {
      window.clearTimeout(timeout)
      // The next widget tries to load it again.
      script?.remove()
      onFail?.()
    }
    const render = () => {
      window.clearTimeout(timeout)
      if (!ref.current || !window.turnstile) return
      try {
        widgetId = window.turnstile.render(ref.current, {
          sitekey: siteKey,
          action,
          callback: (token: string) => onVerify(token),
          'error-callback': () => {
            onExpire?.()
            onFail?.()
          },
          'expired-callback': () => onExpire?.(),
        })
      } catch {
        onFail?.()
      }
    }

    if (window.turnstile) {
      render()
    } else {
      // A previous page may have started loading the script before navigation.
      script = document.querySelector<HTMLScriptElement>('#cf-turnstile')
      if (!script) {
        script = document.createElement('script')
        script.id = 'cf-turnstile'
        script.src =
          'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.defer = true
        document.head.appendChild(script)
      }
      script.addEventListener('load', render, { once: true })
      script.addEventListener('error', scriptFailed, { once: true })
      timeout = window.setTimeout(() => onFail?.(), LOAD_TIMEOUT_MS)
    }
    return () => {
      window.clearTimeout(timeout)
      script?.removeEventListener('load', render)
      script?.removeEventListener('error', scriptFailed)
      if (widgetId) window.turnstile?.remove(widgetId)
    }
  }, [siteKey, action, onVerify, onExpire, onFail])

  if (!siteKey) {
    return (
      <Alert variant='destructive'>
        <AlertDescription>
          {t('Turnstile is enabled but site key is empty.')}
        </AlertDescription>
      </Alert>
    )
  }

  return <div ref={ref} className={className} />
}
