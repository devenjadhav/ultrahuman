import type { SearchHistoryEntry } from '@ultrahuman/core'
import { Client } from './api/client'
import { endpoints } from './api/endpoints'
import { preferences } from './preferences'

const history = (account: string) =>
  preferences.getState().searchHistory?.[account] ?? []
const same = (a: SearchHistoryEntry, b: SearchHistoryEntry) =>
  a.type === b.type && a.value === b.value

/** Reconcile older local-only profiles and edits made while the service was offline. */
export class HistorySync {
  private dirty = new Set<string>()
  private active = new Set<string>()
  private stopped = false
  private publishing = false
  private unsubscribe: () => void
  constructor(private api: Client) {
    this.unsubscribe = preferences.subscribe((next, prev) => {
      if (this.publishing || next.searchHistory === prev.searchHistory) return
      for (const [account, entries] of Object.entries(next.searchHistory ?? {}))
        if (entries !== prev.searchHistory?.[account]) this.refresh(account)
    })
  }
  refresh(account: string) {
    this.dirty.add(account)
    if (this.active.has(account) || this.stopped) return
    this.active.add(account)
    void this.flush(account)
      .catch(() => {})
      .finally(() => this.active.delete(account))
  }
  private async flush(account: string) {
    const path = endpoints.history(account)
    while (!this.stopped && this.dirty.delete(account)) {
      let remote = await this.api.get<SearchHistoryEntry[]>(path)
      for (const item of history(account)) {
        if (this.stopped) return
        if (!remote.some((r) => same(r, item) && r.timestamp >= item.timestamp))
          remote = await this.api.post<SearchHistoryEntry[]>(path, item)
      }
      if (this.stopped || this.dirty.has(account)) continue
      this.publishing = true
      try {
        preferences.setState((s) => ({
          searchHistory: { ...s.searchHistory, [account]: remote },
        }))
      } finally {
        this.publishing = false
      }
    }
  }
  stop() {
    this.stopped = true
    this.unsubscribe()
  }
}
