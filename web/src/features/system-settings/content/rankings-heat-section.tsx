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
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { Button } from '@/components/ui/button'
import {
  ModelRowsEditor,
  parseModelRows,
  QueryContent,
  toModelRowDrafts,
  type ModelRowField,
} from '@/features/subscriptions/admin-ui'
import { useSubscriptionModels } from '@/features/subscriptions/hooks/use-admin-plans'
import { handleServerError } from '@/lib/handle-server-error'

import {
  SettingsForm,
  SettingsSwitchField,
} from '../components/settings-form-layout'
import { SettingsPageFormActions } from '../components/settings-page-context'
import { SettingsSection } from '../components/settings-section'
import {
  generateRankingsHeat,
  getRankingsHeatConfig,
  updateRankingsHeatConfig,
  type RankingsHeatConfigResponse,
} from './rankings-heat-api'

const CONFIG_QUERY_KEY = ['rankings', 'admin-config'] as const
const FIELD_KEYS = ['base_heat', 'growth_pct', 'volatility_pct'] as const

export function RankingsHeatSection() {
  const { t } = useTranslation()
  const query = useQuery({
    meta: { errorRedirect: false },
    queryKey: CONFIG_QUERY_KEY,
    queryFn: getRankingsHeatConfig,
    // Edits must not be replaced by a refetch in the background.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  return (
    <SettingsSection title={t('Rankings heat')}>
      <QueryContent query={query}>
        {(config) => <HeatForm key={query.dataUpdatedAt} config={config} />}
      </QueryContent>
    </SettingsSection>
  )
}

function HeatForm(props: { config: RankingsHeatConfigResponse }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const models = useSubscriptionModels()
  const { config } = props
  const [enabled, setEnabled] = useState(config.enabled)
  const [disclose, setDisclose] = useState(config.disclose)
  const [rows, setRows] = useState(() =>
    toModelRowDrafts(config.models ?? [], FIELD_KEYS)
  )
  const [rowsChanged, setRowsChanged] = useState(false)
  const fields: ModelRowField<(typeof FIELD_KEYS)[number]>[] = [
    {
      key: 'base_heat',
      label: t('Base heat'),
      min: 0,
      max: 1_000_000_000_000_000,
      step: 1,
    },
    {
      key: 'growth_pct',
      label: t('Growth % per 30 days'),
      min: -90,
      max: 90,
      step: 0.1,
    },
    {
      key: 'volatility_pct',
      label: t('Volatility %'),
      min: 0,
      max: 100,
      step: 0.1,
    },
  ]
  const parsed = parseModelRows(rows, fields)
  const isDirty =
    rowsChanged || enabled !== config.enabled || disclose !== config.disclose

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['rankings'] })
  }
  const save = useMutation({
    mutationFn: updateRankingsHeatConfig,
    onSuccess: () => {
      toast.success(t('Settings saved'))
      refresh()
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })
  const generate = useMutation({
    mutationFn: generateRankingsHeat,
    onSuccess: () => {
      toast.success(t('Rankings heat generated'))
      refresh()
    },
    onError: (error) => handleServerError(error, t('Operation failed')),
  })
  const handleSave = () => {
    if (!parsed) return
    save.mutate({
      enabled,
      disclose,
      models: parsed.map((row) => ({
        ...row,
        base_heat: Math.round(row.base_heat),
      })),
    })
  }

  return (
    <SettingsForm
      onSubmit={(event) => {
        event.preventDefault()
        handleSave()
      }}
    >
      <SettingsPageFormActions
        onSave={handleSave}
        isSaving={save.isPending}
        isSaveDisabled={!isDirty || !parsed}
      />
      <SettingsSwitchField
        checked={enabled}
        onCheckedChange={setEnabled}
        label={t('Add sample heat to the public rankings')}
        description={t(
          'Sample heat is stored on its own. It never enters the usage log, costs, commissions or analytics.'
        )}
      />
      <SettingsSwitchField
        checked={disclose}
        onCheckedChange={setDisclose}
        label={t('Tell visitors that the heat includes sample data')}
      />
      <div className='space-y-3'>
        <h4 className='text-sm font-medium'>{t('Models')}</h4>
        <ModelRowsEditor
          rows={rows}
          onChange={(next) => {
            setRows(next)
            setRowsChanged(true)
          }}
          fields={fields}
          models={models.data?.map((item) => item.model) ?? []}
          initialValues={{
            base_heat: '100000',
            growth_pct: '5',
            volatility_pct: '10',
          }}
          emptyText={t('No model has sample heat yet.')}
        />
      </div>
      <div className='space-y-2'>
        <div className='flex flex-wrap items-center gap-4'>
          <Button
            type='button'
            variant='outline'
            disabled={isDirty || !config.enabled || generate.isPending}
            onClick={() => generate.mutate()}
          >
            {generate.isPending ? t('Generating...') : t('Generate now')}
          </Button>
          <span className='text-muted-foreground text-sm'>
            {config.last_generated_day
              ? t('Last generated day: {{day}}', {
                  day: config.last_generated_day,
                })
              : t('Nothing has been generated yet.')}
          </span>
        </div>
        <p className='text-muted-foreground text-xs'>
          {t(
            'Creates the sample heat of the last 60 days again from the saved settings. Save your changes first.'
          )}
        </p>
      </div>
    </SettingsForm>
  )
}
