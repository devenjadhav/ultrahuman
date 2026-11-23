import { createStore } from 'zustand/vanilla'
import type { ListId } from '@ultrahuman/core'
interface Preferences {
  theme: 'snow' | 'carbon'
  lastLists: Record<string, ListId>
  paneWidths: Record<string, number>
}
let saved: Partial<Preferences> = {}
try {
  saved = JSON.parse(localStorage.getItem('ultrahuman.ui') ?? '{}') ?? {}
} catch {}
export const preferences = createStore<Preferences>(() => ({
  theme: 'snow',
  lastLists: {},
  paneWidths: {},
  ...saved,
}))
preferences.subscribe((s) => {
  try {
    localStorage.setItem('ultrahuman.ui', JSON.stringify(s))
  } catch {}
})
