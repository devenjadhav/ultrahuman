import { createStore } from 'zustand/vanilla'
import type { ListId } from '@ultrahuman/core'
export interface Preferences {
  searchHistory: Record<string, import('@ultrahuman/core').SearchHistoryEntry[]>
  contactsCollapsed?: boolean
  showSenderFullNames?: boolean
  threadImageSenders: Record<string, string[]>
  commandPreferences?: {
    dismissed: string[]
    hintsEnabled: boolean
    toggles: Record<string, boolean>
    snippetUsage: Record<string, number>
    backtick: boolean
    nudgeSeen: boolean
    labelUsage: Record<string, number>
    lastTime: Record<
      string,
      { label: string; date: number; onlyIfNoReply: boolean }
    >
  }
  theme: 'snow' | 'carbon'
  lastLists: Record<string, ListId>
  paneWidths: Record<string, number>
}
export function imageAllowed(state: Preferences, account: string, sender: string) {
  return state.threadImageSenders?.[account]?.includes(sender.trim().toLowerCase()) ?? false
}
let saved: Partial<Preferences> = {}
try {
  saved = JSON.parse(localStorage.getItem('ultrahuman.ui') ?? '{}') ?? {}
} catch {}
export const preferences = createStore<Preferences>(() => ({
  searchHistory: {},
  threadImageSenders: {},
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
