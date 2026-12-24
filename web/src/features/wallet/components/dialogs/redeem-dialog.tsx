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
import { ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Dialog } from '@/components/dialog'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import { useRedemption } from '../../hooks/use-redemption'

type RedeemDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Where codes are sold, when the site has such a page. */
  topupLink?: string
  onRedeemed: () => void
}

/** Codes add to the balance or open a subscription. */
export function RedeemDialog(props: RedeemDialogProps) {
  const { t } = useTranslation()
  const { redeeming, redeemCode } = useRedemption()
  const [code, setCode] = useState('')

  const redeem = async () => {
    if (!(await redeemCode(code.trim()))) return
    setCode('')
    props.onOpenChange(false)
    props.onRedeemed()
  }

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
      title={t('Redeem a code')}
      description={t('A code adds to your balance or opens a subscription.')}
      contentClassName='sm:max-w-120'
    >
      <form
        className='flex flex-col gap-6'
        onSubmit={(event) => {
          event.preventDefault()
          void redeem()
        }}
      >
        {props.topupLink && (
          <a
            href={props.topupLink}
            target='_blank'
            rel='noopener noreferrer'
            className={buttonVariants({
              variant: 'link',
              className: 'w-fit px-0',
            })}
          >
            {t('Buy redemption code')}
            <ExternalLink data-icon='inline-end' aria-hidden='true' />
          </a>
        )}
        <div className='flex flex-col gap-1.5'>
          <Label htmlFor='redemption-code'>{t('Have a Code?')}</Label>
          <Input
            id='redemption-code'
            value={code}
            autoComplete='off'
            onChange={(event) => setCode(event.target.value)}
            placeholder={t('Enter your redemption code')}
          />
        </div>
        <div className='flex justify-end'>
          <Button type='submit' disabled={redeeming || !code.trim()}>
            {redeeming ? t('Processing...') : t('Redeem')}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
