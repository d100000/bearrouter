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
import { useTranslation } from 'react-i18next'

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

/** What people ask before they pay. The rules are the same for every plan. */
export function PlanFaq(props: {
  /** Only what bears on the payment itself. */
  short?: boolean
}) {
  const { t } = useTranslation()
  const beforePaying = [
    {
      question: t('Does it renew by itself?'),
      answer: t(
        'No. Every payment buys one period. You get a reminder before it ends and renew if you want to; the end date then moves on by one period.'
      ),
    },
    {
      question: t('Can I get a refund or move to a lower plan?'),
      answer: t(
        'No. If you are not sure, start with one month. When you switch to a longer period later, what you paid for unexpired periods is deducted.'
      ),
    },
    {
      question: t('What happens when the quota is used up?'),
      answer: t(
        'Requests go on with your balance, pay as you go. You can turn that off or set a daily limit, wait for the quota to refill, or upgrade.'
      ),
    },
    {
      question: t('How do upgrades work?'),
      answer: t(
        'At any time. You pay the price difference, the higher plan applies at once, the end date stays the same and what you have used still counts.'
      ),
    },
  ]
  const more = [
    {
      question: t('How are the quotas counted?'),
      answer: t(
        'The 5-hour, weekly and monthly quotas run side by side. The 5 hours start with your first request, the week and the month on the day your plan starts. Each refills by itself.'
      ),
    },
    {
      question: t('Do later changes to a plan affect me?'),
      answer: t(
        'No. The quotas, models and limits you bought stay as they are until your plan ends.'
      ),
    },
    {
      question: t('Which models are not covered?'),
      answer: t(
        'Models marked “Balance only” in the model list. They are always paid from your balance.'
      ),
    },
  ]
  const items = props.short ? beforePaying : [...beforePaying, ...more]

  return (
    <Accordion>
      {items.map((item) => (
        <AccordionItem key={item.question} value={item.question}>
          <AccordionTrigger className='py-4'>{item.question}</AccordionTrigger>
          <AccordionContent className='max-w-160 pb-4'>
            {item.answer}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}
