import type { Account, ServerEvent } from '@ultrahuman/core'
import { createStore } from 'zustand/vanilla'
import { Client } from './api/client'
import { endpoints as url } from './api/endpoints'
import { Mailbox } from './store'
import { EventBus, connect } from './events'
import { HistorySync } from './history'
import { Modifiers } from './modifiers'
type NotificationEvent = Extract<ServerEvent, { type: 'notification' }>
export function notify(e: NotificationEvent) {
  if (window.NativeApi?.createNotification)
    void window.NativeApi.createNotification({ ...e, id: e.messageId }).catch(
      console.error,
    )
  else if (
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted'
  )
    new Notification(e.title, { body: e.body })
}
export class Runtime {
  accounts = createStore<{
    items: Account[]
    loaded?: boolean
    loading?: boolean
    error?: string
  }>(() => ({
    items: [],
  }))
  boxes = new Map<string, Mailbox>()
  mailbox = (id: string) => {
    let box = this.boxes.get(id)
    if (!box) {
      box = new Mailbox(id, this.api)
      this.boxes.set(id, box)
    }
    return box
  }
  modifiers = new Modifiers(this.mailbox)
  constructor(
    readonly api: Client,
    readonly bus = new EventBus(),
    readonly notifier = notify,
  ) {}
  private history?: HistorySync
  loadAccounts = async () => {
    this.accounts.setState({ loading: true })
    try {
      this.accounts.setState({
        items: (await this.api.get<Account[]>(url.accounts)).sort(
          (a, b) => a.position - b.position,
        ),
        loaded: true,
        loading: false,
        error: undefined,
      })
      for (const account of this.accounts.getState().items)
        this.history?.refresh(account.id)
    } catch (e) {
      this.accounts.setState({ loading: false, error: String(e) })
    }
  }
  refresh(
    box: Mailbox,
    ids?: string[],
    lists = Object.keys(box.state.lists) as import('@ultrahuman/core').ListId[],
  ) {
    const keepMatchingPreloads = ids !== undefined
    if (!ids) {
      box.prefetchThreads([])
      ids = Object.keys(box.state.threads).filter(
        (id) => box.state.threads[id]?.messages,
      )
    }
    for (const id of ids) {
      if (!box.state.threads[id]) continue
      box.invalidateDetail(id)
      if (box.state.threads[id]?.messages)
        box.refreshDetail(id)
    }
    // A scoped change invalidates the named bodies, even if their summaries
    // stay identical. Other speculative bodies can survive list reconciliation.
    for (const l of lists) {
      if (box.state.lists[l])
        void box.load(l, 'refresh', undefined, { keepMatchingPreloads })
    }
  }
  start(live = true) {
    this.history = new HistorySync(this.api)
    void this.loadAccounts()
    const off = this.bus.subscribe((e) => {
      switch (e.type) {
        case 'accounts.changed':
          void this.loadAccounts()
          break
        case 'modifier.status':
          this.modifiers.status(e)
          break
        case 'notification':
          this.notifier(e)
          break
        case 'threads.changed':
          this.refresh(this.mailbox(e.accountId), e.threadIds, e.listIds)
          break
        case 'labels.changed': {
          const box = this.mailbox(e.accountId)
          box.backgroundRead(url.labels(box.id), () => box.refreshLabels())
          break
        }
        case 'catalog.changed': {
          const box = this.mailbox(e.accountId)
          box.api.invalidate(url.splits(e.accountId))
          box.api.invalidate(url.snippets(e.accountId))
          void box.catalog()
          break
        }
        case 'settings.changed': {
          const box = this.mailbox(e.accountId)
          box.api.invalidate(url.settings(e.accountId))
          box.backgroundRead(url.settings(box.id), () => box.settings())
          break
        }
        case 'sync.status':
          this.mailbox(e.accountId).store.setState({ sync: e.status })
          break
      }
    })
    const stop = live
      ? connect(this.api.base, this.bus, () => {
          this.modifiers.recover()
          void this.loadAccounts()
          for (const box of this.boxes.values()) {
            this.refresh(box)
            if (box.state.catalogReady) void box.catalog()
            if (box.state.settings) box.backgroundRead(url.settings(box.id), () => box.settings())
            box.backgroundRead(url.sync(box.id), () => box.sync())
            box.backgroundRead(url.labels(box.id), () => box.refreshLabels())
          }
        })
      : () => {}
    return () => {
      this.history?.stop()
      off()
      stop()
    }
  }
}
