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
/** What the sign-up page reports about how the form was filled in. */
export type SignupBehavior = {
  /** One entry per typed character: pause since the previous one and how long the key was held, in ms. */
  keys: { gap: number; hold: number }[]
  /** The answer received text that was not typed. */
  pasted: boolean
  /** Pointer samples: ms since the form opened, x, y. */
  pointer: [number, number, number][]
  touches: number
  navigation_keys: number
}

const MAX_KEYS = 64
const MAX_POINTER_SAMPLES = 300
const POINTER_SAMPLE_INTERVAL_MS = 40

type TypedKey = { gap: number; hold: number; code: string; held: boolean }

/**
 * Records how the verification answer is typed and how the pointer moves.
 * It keeps timings and positions only, never the characters typed, and it
 * watches the answer field alone: the other fields are not observed.
 */
export function createSignupBehaviorRecorder(startedAt: number) {
  let keys: TypedKey[] = []
  let pasted = false
  const pointer: [number, number, number][] = []
  let touches = 0
  let navigationKeys = 0
  let pendingCode = ''
  let lastTypedAt = 0
  let lastPointerAt = -POINTER_SAMPLE_INTERVAL_MS
  const pressedAt = new Map<string, number>()

  const clearTyped = () => {
    keys = []
    pasted = false
    lastTypedAt = 0
  }
  const resetAnswer = () => {
    clearTyped()
    pendingCode = ''
    pressedAt.clear()
  }

  return {
    /** keydown on the answer field. */
    keyDown(code: string, now: number) {
      if (!pressedAt.has(code)) pressedAt.set(code, now)
      pendingCode = code
    },
    /** keyup on the answer field. */
    keyUp(code: string, now: number) {
      const downAt = pressedAt.get(code)
      pressedAt.delete(code)
      if (downAt === undefined) return
      for (let index = keys.length - 1; index >= 0; index--) {
        const key = keys[index]
        if (key.code === code && !key.held) {
          key.hold = Math.max(0, Math.round(now - downAt))
          key.held = true
          break
        }
      }
    },
    /** input on the answer field: what kind of edit, how many characters it added, the new length. */
    input(inputType: string, inserted: number, length: number, now: number) {
      if (length === 0) {
        // The visitor starts the answer again.
        resetAnswer()
        return
      }
      if (inputType.startsWith('delete') || inputType.startsWith('history')) {
        return
      }
      // An input method editor, as on some phone keyboards, reports the keys
      // it handles as composition.
      const composed =
        inputType === 'insertCompositionText' ||
        inputType === 'insertFromComposition'
      if (inputType !== 'insertText' && !composed) {
        // Pasted, dropped or filled in by the browser.
        pasted = true
        return
      }
      if (inserted !== 1) {
        // An editor rewrites its own text while composing. Several
        // characters in one ordinary input were not typed.
        if (!composed) pasted = true
        return
      }
      if (length === 1) {
        // The character replaced everything that was there, a pasted answer
        // included: the visitor starts again by hand. Its own key is still
        // down, so the keys being held are kept.
        clearTyped()
      }
      keys.push({
        gap: lastTypedAt === 0 ? 0 : Math.max(0, Math.round(now - lastTypedAt)),
        hold: 0,
        code: pendingCode,
        held: false,
      })
      if (keys.length > MAX_KEYS) keys.shift()
      lastTypedAt = now
    },
    /** A mouse or pen moved over the page. */
    pointerMove(x: number, y: number, now: number) {
      const elapsed = Math.round(now - startedAt)
      if (elapsed - lastPointerAt < POINTER_SAMPLE_INTERVAL_MS) return
      lastPointerAt = elapsed
      pointer.push([elapsed, Math.round(x), Math.round(y)])
      if (pointer.length > MAX_POINTER_SAMPLES) pointer.shift()
    },
    touch() {
      touches = Math.min(touches + 1, 9999)
    },
    navigationKey() {
      navigationKeys = Math.min(navigationKeys + 1, 9999)
    },
    /** A new question was shown: the answer starts again, the pointer path stays. */
    resetAnswer,
    snapshot(): SignupBehavior {
      return {
        keys: keys.map((key) => ({ gap: key.gap, hold: key.hold })),
        pasted,
        pointer: pointer.map((sample) => [...sample]),
        touches,
        navigation_keys: navigationKeys,
      }
    },
  }
}

export type SignupBehaviorRecorder = ReturnType<
  typeof createSignupBehaviorRecorder
>
