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
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { useApiAddress } from '@/features/keys/hooks/use-api-address'
import { fetchFullKey } from '@/features/keys/lib/created-key'
import { defaultKeyQueryOptions } from '@/features/keys/lib/default-key'
import type { SubscriptionOverview } from '@/features/my-subscription/types'
import { useCopyToClipboard } from '@/hooks/use-copy-to-clipboard'
import { getUserModels } from '@/lib/api'
import { handleServerError } from '@/lib/handle-server-error'
import { requireServerSuccess } from '@/lib/server-error-message'

import { buildExampleRequest } from '../../lib/example-request'

const FALLBACK_MODEL = 'gpt-4o-mini'

/** Step three: a request that works as pasted. */
export function RequestStep(props: { overview: SubscriptionOverview }) {
  const { t } = useTranslation()
  const address = useApiAddress()
  const { copyToClipboard } = useCopyToClipboard()
  const keyQuery = useQuery(defaultKeyQueryOptions)
  const planModel = props.overview.subscription?.models?.[0]
  const modelsQuery = useQuery({
    queryKey: ['user-models'],
    queryFn: async () => requireServerSuccess(await getUserModels()),
    enabled: !planModel,
  })
  const model = planModel ?? modelsQuery.data?.data?.[0] ?? FALLBACK_MODEL
  const apiKey = keyQuery.data

  const copying = useMutation({
    mutationFn: async (id: number) =>
      buildExampleRequest({ address, model, apiKey: await fetchFullKey(id) }),
    onSuccess: copyToClipboard,
    onError: (error) =>
      handleServerError(error, t('The key could not be loaded')),
  })

  return (
    <div className='flex min-w-0 flex-col gap-6'>
      <p className='text-muted-foreground max-w-[42rem] text-sm'>
        {t(
          'Paste this into a terminal, or put the same address and key into your client. The copied text contains your full key.'
        )}
      </p>
      <pre className='border-line-strong max-w-full overflow-x-auto rounded-lg border p-4 font-mono text-xs leading-6'>
        {buildExampleRequest({
          address,
          model,
          apiKey: apiKey ? `sk-${apiKey.key}` : 'sk-…',
        })}
      </pre>
      <div className='flex flex-wrap items-center gap-3'>
        <Button
          size='lg'
          disabled={!apiKey || copying.isPending}
          onClick={() => apiKey && copying.mutate(apiKey.id)}
        >
          {t('Copy example')}
        </Button>
        <Button
          size='lg'
          variant='ghost'
          nativeButton={false}
          render={<Link to='/playground' />}
        >
          {t('Try it in the Playground')}
        </Button>
      </div>
      <p className='text-muted-foreground text-xs' role='status'>
        {t('Waiting for your first request. This page moves on by itself.')}
      </p>
    </div>
  )
}
