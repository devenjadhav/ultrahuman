import { useStore } from 'zustand'
import { preferences } from '../../data/preferences'
export interface HistoryEntry {
  value: string
  type: 'query' | 'contact'
  timestamp: string
}
type HistoryPrefs = { searchHistory?: Record<string, HistoryEntry[]> }
const empty: HistoryEntry[] = []
const histories = (s: HistoryPrefs) => s.searchHistory ?? {}
export function useHistory(account: string) {
  return useStore(
    preferences,
    (s) => histories(s as HistoryPrefs)[account] ?? empty,
  )
}
export function recordSearch(
  account: string,
  value: string,
  type: HistoryEntry['type'] = 'query',
  timestamp = new Date().toISOString(),
) {
  value = value.trim()
  if (!value) return
  preferences.setState((s) => {
    const all = histories(s as HistoryPrefs)
    const entries = all[account] ?? []
    const same = (e: HistoryEntry) => e.type === type && e.value === value
    if (entries.some((e) => same(e) && e.timestamp > timestamp)) return s
    const next = [
      ...entries.filter((e) => !same(e)),
      { value, type, timestamp },
    ]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 15)
    return { ...s, searchHistory: { ...all, [account]: next } }
  })
}
