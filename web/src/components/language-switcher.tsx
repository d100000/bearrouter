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
import { ChevronDown, Globe } from 'lucide-react'
import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useStatus } from '@/hooks/use-status'
import {
  getEnabledLanguageOptions,
  normalizeInterfaceLanguage,
} from '@/i18n/languages'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth-store'

type LanguageSwitcherProps = {
  className?: string
  /** Shows only an icon on phones, where the header has little room. */
  compact?: boolean
}

/**
 * Lists the languages the site offers, each in its own name. Renders nothing
 * when there is only one.
 */
export function LanguageSwitcher(props: LanguageSwitcherProps) {
  const { i18n, t } = useTranslation()
  const { status } = useStatus()
  const user = useAuthStore((s) => s.auth.user)
  const currentLanguage = normalizeInterfaceLanguage(i18n.language)
  const options = useMemo(() => getEnabledLanguageOptions(status), [status])
  const current = options.find((option) => option.code === currentLanguage)

  const handleChangeLanguage = useCallback(
    async (code: string) => {
      await i18n.changeLanguage(code)
      if (user) {
        try {
          await api.put('/api/user/self', { language: code })
        } catch {
          // Best-effort persistence; don't block the UI on failure
        }
      }
    },
    [i18n, user]
  )

  if (options.length < 2) return null

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={
          <Button
            variant='ghost'
            className={cn(
              'text-muted-foreground aria-expanded:text-foreground px-2 hover:bg-transparent aria-expanded:bg-transparent',
              props.className
            )}
          />
        }
      >
        <span className='sr-only'>{t('Change language')}</span>
        {props.compact && (
          <Globe aria-hidden='true' className='size-4 sm:hidden' />
        )}
        <span className={cn(props.compact && 'max-sm:sr-only')}>
          {current?.label ?? currentLanguage}
        </span>
        <ChevronDown
          aria-hidden='true'
          className={cn('size-3.5', props.compact && 'max-sm:hidden')}
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-40'>
        {options.map((language) => {
          const selected = language.code === currentLanguage
          return (
            <DropdownMenuItem
              key={language.code}
              aria-current={selected || undefined}
              onClick={() => handleChangeLanguage(language.code)}
            >
              <span
                aria-hidden='true'
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  selected && 'bg-primary'
                )}
              />
              {language.label}
            </DropdownMenuItem>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
