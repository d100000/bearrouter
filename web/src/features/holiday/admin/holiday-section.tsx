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
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { QueryContent } from '@/features/subscriptions/admin-ui'
import { SettingsSwitchField } from '@/features/system-settings/components/settings-form-layout'
import { SettingsPageFormActions } from '@/features/system-settings/components/settings-page-context'
import { SettingsSection } from '@/features/system-settings/components/settings-section'
import { handleServerError } from '@/lib/handle-server-error'

import type { HolidayThemeId } from '../types'
import {
  getHolidayConfig,
  previewHolidayConfig,
  updateHolidayConfig,
  type HolidayConfig,
} from './api'
import { HolidayDisplay } from './holiday-display'
import { HolidayNow } from './holiday-now'
import { HolidayOverride } from './holiday-override'
import { HolidayThemeTable } from './holiday-theme-table'
import { HolidayTimeline } from './holiday-timeline'
import { readYear } from './year'

const CONFIG_QUERY_KEY = ['holiday', 'admin-config'] as const

/** The settings of the holiday themes, with a preview of every change. */
export function HolidaySection() {
  const { t } = useTranslation()
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: CONFIG_QUERY_KEY,
    queryFn: getHolidayConfig,
    // Edits must not be replaced by a refetch in the background.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // The form keeps its own copy, so an old one must not fill it.
    gcTime: 0,
  })
  return (
    <SettingsSection title={t('Style settings')}>
      <QueryContent query={query}>
        {(config) => <HolidayForm config={config} />}
      </QueryContent>
    </SettingsSection>
  )
}

function HolidayForm(props: { config: HolidayConfig }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [saved, setSaved] = useState(props.config)
  const [draft, setDraft] = useState(props.config)
  const [time, setTime] = useState<number | null>(null)
  const [look, setLook] = useState<HolidayThemeId | null>(null)
  const topRef = useRef<HTMLDivElement>(null)
  const isDirty = JSON.stringify(draft) !== JSON.stringify(saved)

  const { enabled, themes, override } = draft
  const year = useQuery({
    meta: { errorRedirect: false },
    queryKey: ['holiday', 'admin-year', { enabled, themes, override }],
    queryFn: async () => readYear(await previewHolidayConfig(draft)),
    placeholderData: keepPreviousData,
  })
  const save = useMutation({
    mutationFn: updateHolidayConfig,
    onSuccess: (_, config) => {
      setSaved(config)
      toast.success(t('Settings saved'))
      void queryClient.invalidateQueries({ queryKey: ['status'] })
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })

  const change = (part: Partial<HolidayConfig>) =>
    setDraft((current) => ({ ...current, ...part }))
  const handleSwitch = (next: HolidayConfig['override']) => {
    // Goes live at once, without the other changes that are not saved yet.
    save.mutate(
      { ...saved, override: next },
      {
        onSuccess: () => {
          change({ override: next })
          setTime(null)
          setLook(null)
        },
      }
    )
  }
  const handleLook = (theme: HolidayThemeId) => {
    setLook(theme)
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  return (
    // Positioned: the hidden texts for screen readers must scroll with it.
    <div ref={topRef} className='relative scroll-mt-6 space-y-12'>
      <SettingsPageFormActions
        onSave={() => save.mutate(draft)}
        isSaving={save.isPending}
        isSaveDisabled={!isDirty}
      />
      <SettingsSwitchField
        controlId='holiday-enabled'
        checked={draft.enabled}
        onCheckedChange={(checked) => change({ enabled: checked })}
        label={t('Change the style of the site on holidays')}
        description={t(
          'The themes only decorate the pages. Content and functions stay the same.'
        )}
      />
      <QueryContent query={year} className='space-y-12'>
        {(data) => (
          <>
            <HolidayNow config={draft} year={data} time={time} look={look} />
            <HolidayTimeline
              config={draft}
              year={data}
              time={time}
              onChange={(next) => {
                setTime(next)
                setLook(null)
              }}
            />
            <HolidayOverride
              config={draft}
              now={data.now}
              isSaving={save.isPending}
              onSwitch={handleSwitch}
            />
            <HolidayThemeTable
              config={draft}
              year={data}
              onChange={(theme, setting) =>
                change({ themes: { ...draft.themes, [theme]: setting } })
              }
              onLook={handleLook}
            />
          </>
        )}
      </QueryContent>
      <HolidayDisplay config={draft} onChange={change} />
    </div>
  )
}
