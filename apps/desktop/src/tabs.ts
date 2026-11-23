import type { Account, Backdrop } from './native-api'
export interface Tab {
  id: string
  title: string
  account?: Account
  backdrop: Backdrop
  badge?: string
  loginUuid?: string
  provider?: string
}
export interface TabState {
  tabs: Tab[]
  selected: string
}
export function blankTab(): Tab {
  return { id: crypto.randomUUID(), title: 'New Account', backdrop: {} }
}
const maxTabs = 20
export class Tabs {
  readonly items: Tab[]
  selected: string
  constructor(state?: TabState) {
    const items = state?.tabs.length ? state.tabs : [blankTab()]
    const activeIndex = items.findIndex((t) => t.id === state?.selected)
    const start = Math.max(0, Math.min(activeIndex - maxTabs / 2, items.length - maxTabs))
    this.items = items.slice(start, start + maxTabs)
    this.selected = this.items.find((t) => t.id === state?.selected)?.id ?? this.items[0]!.id
  }
  get active() {
    return this.items.find((t) => t.id === this.selected)!
  }
  get overflowNeighbor() {
    if (this.items.length < maxTabs) return undefined
    const i = this.items.indexOf(this.active)
    return this.items[i + 1] ?? this.items[i - 1]
  }
  add(tab = blankTab()) {
    this.items.push(tab)
    this.selected = tab.id
    return tab
  }
  select(id: string) {
    if (this.items.some((t) => t.id === id)) this.selected = id
  }
  step(delta: number) {
    const n = this.items.length
    this.selected = this.items[(this.items.indexOf(this.active) + delta + n) % n]!.id
  }
  close(id: string) {
    const index = this.items.findIndex((t) => t.id === id)
    if (index < 0 || this.items.length === 1) return false
    this.items.splice(index, 1)
    if (id === this.selected) this.selected = this.items[Math.min(index, this.items.length - 1)]!.id
    return true
  }
  reorder(id: string, target: string) {
    const index = this.items.findIndex((t) => t.id === id)
    const dest = this.items.findIndex((t) => t.id === target)
    if (index >= 0 && dest >= 0) this.items.splice(dest, 0, ...this.items.splice(index, 1))
  }
  shortcut(key: string, ctrl: boolean, meta: boolean, shift: boolean, mac: boolean) {
    if (key === 'Tab' && ctrl && !meta) this.step(shift ? -1 : 1)
    else if ((mac ? meta : ctrl) && !shift && /^[1-9]$/.test(key))
      this.select(this.items[Number(key) - 1]?.id ?? '')
    else return false
    return true
  }
  snapshot(): TabState {
    return { tabs: this.items, selected: this.selected }
  }
}
