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
import { useState } from 'react'

import { useAuthStore } from '@/stores/auth-store'

import type { OnboardingFlags } from '../lib/overview-state'

const EMPTY_FLAGS: OnboardingFlags = { keyCopied: false, payAsYouGo: false }

function readFlags(storageKey: string): OnboardingFlags {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    return { ...EMPTY_FLAGS, ...(stored as Partial<OnboardingFlags>) }
  } catch {
    return EMPTY_FLAGS
  }
}

/** Progress of the first steps, remembered per account in this browser. */
export function useOnboardingFlags(): {
  flags: OnboardingFlags
  setFlag: (flag: keyof OnboardingFlags) => void
} {
  const userId = useAuthStore((state) => state.auth.user?.id)
  const storageKey = `onboarding:${userId ?? 'unknown'}`
  const [flags, setFlags] = useState(() => readFlags(storageKey))

  const setFlag = (flag: keyof OnboardingFlags) => {
    const next = { ...flags, [flag]: true }
    setFlags(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Private windows may refuse storage; the step still moves on.
    }
  }

  return { flags, setFlag }
}
