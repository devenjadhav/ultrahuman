import { useSyncExternalStore } from 'react'
import type { Account, SplitInbox, Snippet } from '@ultrahuman/core'
import type { Runtime } from '../../data/runtime'
import { endpoints } from '../../data/api/endpoints'
import { preferences } from '../../data/preferences'
import type { Theme } from './theme'
export const palette = {
  thistle: '#714cb6',
  orchid: '#733192',
  bubblegum: '#8d3d62',
  sea: '#1141a8',
  water: '#1173a8',
  shell: '#146a80',
  woods: '#148072',
  grass: '#148018',
  leaf: '#468014',
  wine: '#c25000',
  blush: '#d95972',
  honey: '#db8000',
}
export type Color = keyof typeof palette
export interface AutoLabel {
  name: string
  definition: string
  conditions?: import('./AutoLabels').Condition[]
}
export interface AccountSettings {
  archive?: import('./Archive').ArchivePolicy
  theme?: Theme
  color?: Color
  defaultAlias?: string
  signatures: Record<string, string>
  flags: Record<string, boolean>
  text: Record<string, string>
  removedSplits: string[]
  removedSnippets: string[]
  splitOrder: string[]
  autoLabels: AutoLabel[]
  completed: string[]
  hiddenChecklist?: number
  openedChecklist?: number
  setupComplete?: boolean
}
const empty: AccountSettings = {
  signatures: {},
  flags: {},
  text: {},
  removedSplits: [],
  removedSnippets: [],
  splitOrder: [],
  autoLabels: [],
  completed: [],
}
interface State {
  accounts: Record<string, AccountSettings>
  order: string[]
  disconnected: string[]
}
const initial: State = { accounts: {}, order: [], disconnected: [] }
export class SettingsStore {
  private state: State
  private listeners = new Set<() => void>()
  constructor(private key = 'ultrahuman.settings.v1') {
    this.state = this.read()
  }
  private read(): State {
    try {
      return {
        ...initial,
        ...JSON.parse(localStorage.getItem(this.key) ?? '{}'),
      }
    } catch {
      return initial
    }
  }
  private refresh = () => {
    this.state = this.read()
    this.listeners.forEach((fn) => fn())
  }
  private onStorage = (e: StorageEvent) => {
    if (e.key === this.key || e.key === null) this.refresh()
  }
  subscribe = (fn: () => void) => {
    if (!this.listeners.size) window.addEventListener('storage', this.onStorage)
    this.listeners.add(fn)
    return () => {
      this.listeners.delete(fn)
      if (!this.listeners.size)
        window.removeEventListener('storage', this.onStorage)
    }
  }
  snapshot = () => this.state
  private write(patch: Partial<State>) {
    localStorage.setItem(this.key, JSON.stringify({ ...this.read(), ...patch }))
    this.refresh()
  }
  account(id: string): AccountSettings {
    return { ...empty, ...this.state.accounts[id] }
  }
  update(id: string, patch: Partial<AccountSettings>) {
    this.state = this.read()
    this.write({
      accounts: {
        ...this.state.accounts,
        [id]: { ...this.account(id), ...patch },
      },
    })
  }
  setFlag(id: string, key: string, value: boolean) {
    this.update(id, { flags: { ...this.account(id).flags, [key]: value } })
  }
  setText(id: string, key: string, value: string) {
    this.update(id, { text: { ...this.account(id).text, [key]: value } })
  }
  setSignature(id: string, email: string, text: string) {
    this.update(id, {
      signatures: { ...this.account(id).signatures, [email]: text },
    })
  }
  signatureHtml(account: Account, alias = account.email) {
    const text = this.account(account.id).signatures[alias]
    return text === undefined
      ? alias === account.email
        ? (account.signatureHtml ?? '')
        : ''
      : escapedHtml(text)
  }
  notificationPreferences(id: string) {
    const { flags, text } = this.account(id)
    const lead = {
      '1 min before events': 60,
      '2 mins before events': 120,
      '5 mins before events': 300,
    } as const
    return {
      email: flags.notifications ?? true,
      sounds: flags.sounds ?? true,
      badge: flags.badge ?? true,
      calendarLeadSeconds: lead[text['Notify me:'] as keyof typeof lead] ?? 120,
    }
  }
  reminderDefaults(id: string) {
    const { flags, text } = this.account(id)
    const [hour, minute] = (text.time ?? '08:00').split(':').map(Number)
    const automatic =
      text['Automatically add your default reminder to these messages:']
    return {
      days: Number(text.days ?? 2),
      hour: hour ?? 8,
      minute: minute ?? 0,
      businessDaysOnly: flags.weekdays ?? true,
      triggerCondition:
        text['Reminder condition'] === 'Regardless'
          ? 'REGARDLESS'
          : 'IF_NO_REPLY',
      defaultRemindersTrigger:
        automatic === 'All messages that need a follow-up'
          ? 'AI'
          : automatic === 'All messages with an external recipient'
            ? 'EXTERNAL'
            : 'NONE',
    } as const
  }
  theme(id: string): Theme {
    return (
      this.account(id).theme ??
      (preferences.getState().theme === 'carbon' ? 'dark' : 'light')
    )
  }
  visibleAccounts(accounts: Account[]) {
    const rank = (id: string) => {
      const i = this.state.order.indexOf(id)
      return i < 0 ? Infinity : i
    }
    return accounts
      .filter((a) => !this.state.disconnected.includes(a.id))
      .sort((a, b) => rank(a.id) - rank(b.id) || a.position - b.position)
  }
  reorder(order: string[]) {
    this.write({ order })
  }
  disconnect(id: string) {
    this.write({ disconnected: [...new Set([...this.state.disconnected, id])] })
  }
  reconnect(id: string) {
    this.write({
      disconnected: this.state.disconnected.filter((i) => i !== id),
    })
  }
  async saveSplit(rt: Runtime, split: SplitInbox) {
    const saved = await rt.api.post<SplitInbox>(
      endpoints.splits(split.accountId),
      split,
    )
    rt.mailbox(split.accountId).store.setState((s) => ({
      splits: [...s.splits.filter((i) => i.id !== saved.id), saved].sort(
        (a, b) => a.position - b.position,
      ),
    }))
  }
  async saveSnippet(rt: Runtime, id: string, snippet: Snippet) {
    const saved = await rt.api.post<Snippet>(endpoints.snippets(id), snippet)
    rt.mailbox(id).store.setState((s) => ({
      snippets: [...s.snippets.filter((i) => i.id !== saved.id), saved],
    }))
  }
}
export const settings = new SettingsStore()
export function useSettings(id: string) {
  useSyncExternalStore(settings.subscribe, settings.snapshot)
  return settings.account(id)
}
export function accountAliases(account: Account) {
  return [...new Set([account.email, ...account.aliases.map((a) => a.email)])]
}
export function plainText(html: string) {
  const doc = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>/gi, '\n').replace(/<\/div>/gi, '\n'),
    'text/html',
  )
  return doc.body.textContent?.trimEnd() ?? ''
}
export function escapedHtml(text: string) {
  const el = document.createElement('div')
  el.textContent = text
  return el.innerHTML.replace(/\n/g, '<br>')
}
