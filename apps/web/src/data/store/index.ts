import { withinBulkCutoff, type BulkSelectionTarget } from '@ultrahuman/core'
import { createStore } from 'zustand/vanilla'
import type {
  Thread,
  Draft,
  Message,
  ListId,
  ListPage,
  Modifier,
  Contact,
  Label,
  SplitInbox,
  Snippet,
  SyncStatus,
  QueuedModifier,
} from '@ultrahuman/core'
import { apply, belongs } from '../local-rules'
import { Client, ApiError } from '../api/client'
import { endpoints as url } from '../api/endpoints'
export interface ListState {
  ids: string[]
  matches?: ListPage['matches']
  bulkTarget?: BulkSelectionTarget
  viewport?: { start: number; end: number }
  countComplete?: boolean
  countEstimated?: boolean
  partial?: boolean
  partialReason?: ListPage['partialReason']
  unreadCount: number
  cursor?: string | null
  total: number
  pending: boolean
  loaded: boolean
  error?: string
  retryMore?: boolean
  focus: number
  selectionAnchor?: string
  selected: ReadonlySet<string>
  departing: ReadonlySet<string>
  anchor: number
  pages: number
}
// Spec 16 §6.4, generic error notification. Transport details stay out of list surfaces.
const genericFailure = 'Sorry! Something went wrong.'
export const emptyList: ListState = {
  ids: [],
  unreadCount: 0,
  total: 0,
  pending: false,
  loaded: false,
  focus: 0,
  selected: new Set(),
  departing: new Set(),
  anchor: 0,
  pages: 0,
}
export interface ThreadRequestState {
  loading: boolean
  error?: { status?: number; message: string }
}
interface RetryableError {
  id: string
  message: string
  actionLabel: string
  retry(): void
  refreshKey?: string
}
interface Data {
  failedSends: string[]
  offlineAlert?: boolean
  retryableErrors: RetryableError[]
  catalogLoading: boolean
  catalogReady: boolean
  catalogError?: string
  settingsRevision?: number
  settings?: import('@ultrahuman/core').AccountPreferences
  details: Record<string, ThreadRequestState>
  drafts: Record<string, Draft>
  threads: Record<string, Thread>
  messages: Record<string, Message>
  searchPreview?: ListId
  lists: Partial<Record<ListId, ListState>>
  labels: Label[]
  contacts: Record<string, Contact>
  splits: SplitInbox[]
  snippets: Snippet[]
  sync: SyncStatus
  queue: Record<string, QueuedModifier>
  error?: string
}
function hasBodies(thread?: Thread) {
  return (
    !!thread?.messages?.length &&
    thread.messages.every(
      (m) => m.bodyText !== undefined || m.bodyHtml !== undefined,
    )
  )
}
type Preload = { controller: AbortController; ready: Promise<void>; thread?: Thread }
type Entry = { modifier: Modifier; ids: Set<string>; result?: boolean }
export class Mailbox {
  readonly store = createStore<Data>(() => ({
    failedSends: [],
    retryableErrors: [],
    catalogLoading: false,
    catalogReady: false,
    details: {},
    drafts: {},
    threads: {},
    messages: {},
    lists: {},
    labels: [],
    contacts: {},
    splits: [],
    snippets: [],
    sync: { phase: 'idle' },
    queue: {},
  }))
  private base = new Map<string, Thread>()
  private journal: Entry[] = []
  private departures = new Map<
    ListId,
    Map<string, ReturnType<typeof setTimeout>>
  >()
  private deferredDetails = new Set<string>()
  // Speculative bodies stay outside the store until a reader requests one.
  private preloads = new Map<string, Preload>()
  private detailReaders = new Map<string, number>()
  private detailEpoch = new Map<string, number>()
  private generation = new Map<ListId, number>()
  constructor(
    readonly id: string,
    readonly api: Client,
  ) {}
  get state() {
    return this.store.getState()
  }
  list(l: ListId) {
    return this.state.lists[l] ?? emptyList
  }
  patch(l: ListId, p: Partial<ListState>) {
    this.store.setState({
      lists: { ...this.state.lists, [l]: { ...this.list(l), ...p } },
    })
  }
  async previewSearch(query: string, signal: AbortSignal) {
    const list = `search:${query}` as const
    if (this.state.lists[list]) return
    const path = url.search(this.id, query, undefined, false)
    const page = await this.api.get<ListPage>(path, signal)
    if (signal.aborted || this.state.lists[list] || !page.threads.length) return
    this.ingest(page.threads, true)
    this.store.setState({
      searchPreview: list,
      lists: {
        ...this.state.lists,
        [list]: {
          ...emptyList,
          loaded: true,
          ids: page.threads.map((thread) => thread.id),
          total: page.totalEstimate ?? page.threads.length,
          unreadCount: page.unreadCount ?? 0,
          matches: page.matches,
          partial: true,
          partialReason: 'pending',
        },
      },
    })
  }
  endSearchPreview(query: string, keep: boolean) {
    const list = this.state.searchPreview
    if (!list || list !== `search:${query}`) return
    if (keep) {
      this.store.setState({ searchPreview: undefined })
    } else {
      const lists = { ...this.state.lists }
      delete lists[list]
      this.store.setState({ lists, searchPreview: undefined })
    }
  }
  bulkMembers(target: BulkSelectionTarget, ids: string[]) {
    const include = new Set(target.include),
      exclude = new Set(target.exclude)
    return new Set(
      ids.filter((id) => {
        const t = this.state.threads[id]
        return (
          include.has(id) ||
          (!!t && !exclude.has(id) && withinBulkCutoff(t, target))
        )
      }),
    )
  }
  selectBulk(target: BulkSelectionTarget) {
    const list = this.list(target.listId)
    this.patch(target.listId, {
      bulkTarget: target,
      selected: this.bulkMembers(
        target,
        list.ids.filter((id) => !list.departing.has(id)),
      ),
    })
  }
  private project(ids: string[]) {
    const threads = { ...this.state.threads }
    let messages = this.state.messages
    for (const id of ids) {
      let t = this.base.get(id)
      for (const j of this.journal)
        if (t && j.result !== false) t = apply(t, j.modifier)
      const previous = threads[id]?.messages
      if (t) threads[id] = t
      else delete threads[id]

      // Summary pages retain the hydrated array. Only publish message changes
      // when a detail, modifier, or removal actually touches the index.
      if (previous === t?.messages) continue
      const affected = t ? t.messages : previous
      if (!affected?.length) continue
      if (messages === this.state.messages) messages = { ...messages }
      for (const m of affected) {
        if (t) messages[m.id] = { ...messages[m.id], ...m }
        else delete messages[m.id]
      }
    }
    return { threads, messages }
  }
  private incomingRows(rows: Thread[], keepMatchingPreloads = false) {
    for (const t of rows) {
      const old = this.base.get(t.id)
      // Inbox and split pages can deliver the same summary while its body
      // is warming. Compare only the (at most three) speculative rows.
      if (this.preloads.has(t.id)) {
        const sameSummary =
          keepMatchingPreloads &&
          old &&
          !old.messages &&
          !t.messages &&
          JSON.stringify(old) === JSON.stringify(t)
        const sameDetail = keepMatchingPreloads && this.preloads.get(t.id)?.thread === t
        if (!sameSummary && !sameDetail) this.dropPreload(t.id)
      }
      // The service also projects queued writes. Keep the rollback baseline until
      // the corresponding job settles, even if its invalidation arrives first.
      if (
        old &&
        this.journal.some((j) => j.ids.has(t.id) && j.result !== false)
      ) {
        if (t.messages) this.deferredDetails.add(t.id)
        continue
      }
      this.base.set(t.id, { ...t, messages: t.messages ?? old?.messages })
    }
    return this.project(rows.map((t) => t.id))
  }
  ingest(rows: Thread[], keepMatchingPreloads = false) {
    this.store.setState(this.incomingRows(rows, keepMatchingPreloads))
  }
  private acceptDetail(id: string, thread: Thread, keepMatchingPreloads = false) {
    this.store.setState({
      ...this.incomingRows([thread], keepMatchingPreloads),
      details: { ...this.state.details, [id]: { loading: false } },
    })
  }
  begin(modifier: Modifier) {
    const ids =
      'threadIds' in modifier
        ? modifier.threadIds
        : Object.values(this.state.threads)
            .filter(
              (t) =>
                modifier.type === 'modifyMessageLabels' &&
                t.messages?.some((x) => modifier.messageIds.includes(x.id)),
            )
            .map((t) => t.id)
    const entry: Entry = { modifier, ids: new Set(ids) }
    if (modifier.type === 'modifyMessageLabels') this.prefetchThreads([])
    else for (const id of ids) this.dropPreload(id)
    this.journal.push(entry)
    const update = () => {
      const before = this.state.threads
      this.store.setState(this.project(ids))
      for (const [key, list] of Object.entries(this.state.lists)) {
        const l = key as ListId
        for (const id of ids) {
          const prev = before[id],
            next = this.state.threads[id]
          if (!prev && !next) continue
          const was = prev && belongs(prev, l),
            now = next && belongs(next, l)
          const unreadDelta =
            Number(!!now && !!next?.unreadCount) -
            Number(!!was && !!prev?.unreadCount)
          if (unreadDelta && (list?.ids.includes(id) || (now && !was)))
            this.patch(l, {
              unreadCount: Math.max(0, this.list(l).unreadCount + unreadDelta),
            })
          if (was === now && next) continue
          if (now) this.insert(l, id)
          else if (
            list?.ids.includes(id) &&
            (!next || !l.startsWith('search:'))
          )
            this.depart(l, id)
        }
      }
    }
    update()
    return (success: boolean) => {
      if (entry.result !== undefined) return
      entry.result = success
      while (this.journal[0]?.result !== undefined) {
        const j = this.journal.shift()!
        if (j.result)
          for (const id of j.ids) {
            const t = this.base.get(id)
            if (!t) continue
            const next = apply(t, j.modifier)
            if (next) this.base.set(id, next)
            else this.base.delete(id)
          }
      }
      update()
      for (const id of this.deferredDetails) {
        if (this.journal.some((j) => j.ids.has(id))) continue
        this.deferredDetails.delete(id)
        if (this.base.has(id)) this.refreshDetail(id)
      }
    }
  }
  remove(id: string) {
    this.dropPreload(id)
    this.base.delete(id)
    this.store.setState(this.project([id]))
    for (const key of Object.keys(this.state.lists)) {
      const l = key as ListId
      if (this.list(l).ids.includes(id)) this.depart(l, id)
    }
  }
  private insert(l: ListId, id: string) {
    clearTimeout(this.departures.get(l)?.get(id))
    this.departures.get(l)?.delete(id)
    const s = this.list(l)
    const d = new Set(s.departing)
    const restored = d.delete(id)
    if (s.ids.includes(id) && !restored) return
    const ids = s.ids.includes(id)
      ? s.ids
      : [...s.ids, id].sort(
          (a, b) =>
            (this.state.threads[b]?.lastMessageAt ?? 0) -
            (this.state.threads[a]?.lastMessageAt ?? 0),
        )
    this.patch(l, {
      ids,
      departing: d,
      total: s.total + 1,
      focus: Math.max(0, ids.indexOf(s.ids[s.focus] ?? '')),
    })
  }
  private depart(l: ListId, id: string) {
    const s = this.list(l)
    if (s.departing.has(id)) return
    const d = new Set(s.departing).add(id),
      selected = new Set(s.selected)
    selected.delete(id)
    let focus = s.focus
    if (d.has(s.ids[focus] ?? '')) {
      focus = s.ids.findIndex((v, i) => i >= focus && !d.has(v))
      if (focus < 0)
        focus = s.ids.reduce((last, v, i) => (d.has(v) ? last : i), 0)
    }
    this.patch(l, {
      departing: d,
      total: Math.max(0, s.total - 1),
      focus,
      selected,
    })
    let timers = this.departures.get(l)
    if (!timers) {
      timers = new Map()
      this.departures.set(l, timers)
    }
    timers.set(
      id,
      setTimeout(() => {
        timers.delete(id)
        const current = this.list(l)
        if (!current.departing.has(id)) return
        const ids = current.ids.filter((x) => x !== id),
          departing = new Set(current.departing)
        departing.delete(id)
        this.patch(l, {
          ids,
          departing,
          focus: Math.max(0, ids.indexOf(current.ids[current.focus] ?? '')),
        })
      }, 500),
    )
  }
  async load(
    l: ListId,
    mode: 'first' | 'more' | 'refresh' = 'first',
    signal?: AbortSignal,
    { keepMatchingPreloads = mode !== 'refresh' } = {},
  ) {
    if (l === 'search:' || this.state.searchPreview === l) return
    const old = this.list(l)
    // A local preview can be displayed before the first provider page completes.
    const previewOnly = old.partial && old.pages === 0
    if (
      (mode === 'first' && old.loaded && !previewOnly) ||
      (mode === 'more' && (old.pending || !old.cursor))
    )
      return
    const version =
      (this.generation.get(l) ?? 0) + (mode === 'first' && old.pending ? 0 : 1)
    this.generation.set(l, version)
    this.patch(l, { pending: true, error: undefined, retryMore: false })
    try {
      let cursor = mode === 'more' ? old.cursor : undefined
      let ids = mode === 'more' ? [...old.ids] : []
      let partialReason: ListPage['partialReason']
      let partial = false
      let countComplete, countEstimated
      let unreadCount: number | undefined
      let total = 0,
        pages = mode === 'more' ? old.pages : 0
      const matches = mode === 'more' ? { ...old.matches } : {}
      const rows: Thread[] = []
      do {
        const path = l.startsWith('search:')
          ? url.search(this.id, l.slice(7), cursor ?? undefined)
          : l.startsWith('contact:')
            ? url.contactThreads(this.id, l.slice(8), cursor ?? undefined)
            : url.list(this.id, l, cursor ?? undefined)
        if (mode === 'refresh') this.api.invalidate(path)
        const page = l.startsWith('search:')
          ? await this.api.searchPage(
              path,
              (preview) => {
                if (version !== this.generation.get(l) || signal?.aborted)
                  return
                if (mode !== 'more' && (!old.loaded || previewOnly)) {
                  this.ingest(preview.threads, keepMatchingPreloads)
                  this.patch(l, {
                    loaded: preview.threads.length > 0,
                    ids: preview.threads.map((t) => t.id),
                    total: preview.totalEstimate ?? preview.threads.length,
                    unreadCount: preview.unreadCount ?? 0,
                  })
                }
                this.patch(l, {
                  partial: true,
                  partialReason: 'pending',
                  matches: preview.matches,
                })
              },
              signal,
            )
          : await this.api.get<ListPage>(path, signal)
        countComplete = page.countComplete
        countEstimated = page.countEstimated
        partial ||= !!page.partial
        if (partialReason !== 'failed' && partialReason !== 'offline')
          partialReason = page.partialReason ?? partialReason
        if (version !== this.generation.get(l)) return
        unreadCount = page.unreadCount
        Object.assign(matches, page.matches)
        rows.push(...page.threads)
        ids.push(...page.threads.map((t) => t.id))
        cursor = page.nextCursor
        total = page.totalEstimate ?? ids.length
        pages++
      } while (mode === 'refresh' && cursor && pages < old.pages)
      this.ingest(rows, keepMatchingPreloads)
      const current = this.list(l)
      ids = [...new Set(ids)].filter((id) => {
        const t = this.state.threads[id],
          base = this.base.get(id)
        return t && (!base || !belongs(base, l) || belongs(t, l))
      })
      // A page requested before an optimistic insertion can arrive afterwards.
      for (const id of current.ids) {
        const t = this.state.threads[id],
          base = this.base.get(id)
        if (
          t &&
          base &&
          !belongs(base, l) &&
          belongs(t, l) &&
          !ids.includes(id)
        ) {
          const index = ids.findIndex(
            (other) =>
              (this.state.threads[other]?.lastMessageAt ?? 0) < t.lastMessageAt,
          )
          ids.splice(index < 0 ? ids.length : index, 0, id)
        }
      }
      for (const id of current.departing)
        if (!ids.includes(id)) ids.splice(current.ids.indexOf(id), 0, id)
      const sameFocus = ids.indexOf(current.ids[current.focus] ?? '')
      this.patch(l, {
        ids,
        cursor,
        total,
        pages,
        matches,
        partial,
        partialReason,
        countComplete,
        countEstimated,
        unreadCount:
          unreadCount ??
          ids.filter(
            (id) =>
              !current.departing.has(id) && this.state.threads[id]?.unreadCount,
          ).length,
        loaded: true,
        pending: false,
        error:
          partialReason === 'failed'
            ? genericFailure
            : partialReason === 'offline'
              ? 'Search results may be partial when offline.'
              : undefined,
        focus:
          sameFocus >= 0
            ? sameFocus
            : Math.max(0, Math.min(current.focus, ids.length - 1)),
        selected: current.bulkTarget
          ? this.bulkMembers(
              current.bulkTarget,
              ids.filter((id) => !current.departing.has(id)),
            )
          : new Set([...current.selected].filter((id) => ids.includes(id))),
      })
    } catch {
      if (version === this.generation.get(l))
        this.patch(l, {
          pending: false,
          ...(this.list(l).partialReason === 'pending'
            ? { partial: true, partialReason: 'failed' as const }
            : {}),
          error: signal?.aborted ? undefined : genericFailure,
          retryMore: !signal?.aborted && mode === 'more',
        })
    }
  }
  private dropPreload(id: string) {
    this.preloads.get(id)?.controller.abort()
    this.preloads.delete(id)
  }
  async prefetchThreads(ids: (string | undefined)[]) {
    for (const id of this.preloads.keys())
      if (!ids.includes(id)) this.dropPreload(id)
    for (const id of ids) {
      if (
        !id ||
        this.preloads.has(id) ||
        hasBodies(this.state.threads[id]) ||
        this.journal.some((entry) => entry.ids.has(id))
      )
        continue
      const controller = new AbortController()
      const ready = this.api
        .get<Thread>(url.thread(this.id, id), controller.signal)
        .then((thread) => {
          if (hasBodies(thread)) preload.thread = thread
        })
        .catch(() => {
          // Opening the thread retries normally and owns any visible failure.
          if (this.preloads.get(id) === preload) this.preloads.delete(id)
        })
      const preload: Preload = { controller, ready }
      this.preloads.set(id, preload)
    }
    const focused = ids[0]
    if (!focused) return
    const preload = this.preloads.get(focused)
    if (!preload) return this.state.threads[focused]
    await preload.ready
    if (!preload.controller.signal.aborted) return preload.thread
  }
  hasPrefetchedThread(id: string) {
    return !!this.preloads.get(id)?.thread
  }
  openPrefetchedThread(id: string) {
    const warm = this.preloads.get(id)?.thread
    if (warm && this.state.threads[id]?.messages !== warm.messages)
      this.acceptDetail(id, warm, true)
  }
  async detail(id: string, signal?: AbortSignal) {
    const warm = this.preloads.get(id)?.thread
    if (warm && !signal?.aborted) {
      // A navigation action can publish the body before React mounts the pane.
      if (this.state.threads[id]?.messages === warm.messages) this.dropPreload(id)
      else this.acceptDetail(id, warm)
      return warm
    }
    const epoch = this.detailEpoch.get(id) ?? 0
    const key = JSON.stringify([id, epoch])
    this.detailReaders.set(key, (this.detailReaders.get(key) ?? 0) + 1)
    const setStatus = (status: ThreadRequestState) => {
      if (epoch !== (this.detailEpoch.get(id) ?? 0)) return
      this.store.setState({ details: { ...this.state.details, [id]: status } })
    }
    setStatus({ loading: true })
    try {
      const t = await this.api.get<Thread>(url.thread(this.id, id), signal)
      if (epoch === (this.detailEpoch.get(id) ?? 0)) this.acceptDetail(id, t)
      return t
    } catch (error) {
      if (!signal?.aborted)
        setStatus({
          loading: false,
          error: {
            status: error instanceof ApiError ? error.status : undefined,
            message: String(error),
          },
        })
      throw error
    } finally {
      const remaining = this.detailReaders.get(key)! - 1
      if (remaining) this.detailReaders.set(key, remaining)
      else {
        this.detailReaders.delete(key)
        if (signal?.aborted && this.state.details[id]?.loading)
          setStatus({ loading: false })
      }
    }
  }
  refreshDetail(id: string) {
    this.backgroundRead(url.thread(this.id, id), async () => {
      if (!this.state.threads[id]) return
      try {
        await this.detail(id)
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) this.remove(id)
        else throw error
      }
    })
  }
  invalidateDetail(id: string) {
    this.dropPreload(id)
    this.detailEpoch.set(id, (this.detailEpoch.get(id) ?? 0) + 1)
    this.api.invalidate(url.thread(this.id, id))
  }
  private catalogVersion = 0
  async catalog(signal?: AbortSignal) {
    const version = ++this.catalogVersion
    this.store.setState({ catalogLoading: true, catalogError: undefined })
    try {
      const [splits, snippets] = await Promise.all([
        this.api.get<SplitInbox[]>(url.splits(this.id), signal),
        this.api.get<Snippet[]>(url.snippets(this.id), signal),
      ])
      if (version === this.catalogVersion)
        this.store.setState({
          splits,
          snippets,
          catalogReady: true,
          catalogLoading: false,
        })
    } catch (e) {
      if (version === this.catalogVersion)
        this.store.setState({
          catalogLoading: false,
          catalogError: signal?.aborted ? undefined : String(e),
        })
    }
  }
  private acceptSettings(doc: import('@ultrahuman/core').SettingsDocument) {
    if ((this.state.settingsRevision ?? -1) <= doc.revision)
      this.store.setState({
        settingsRevision: doc.revision,
        settings: doc.settings,
      })
  }
  async settings(signal?: AbortSignal) {
    this.acceptSettings(
      await this.api.get<import('@ultrahuman/core').SettingsDocument>(
        url.settings(this.id),
        signal,
      ),
    )
  }
  async updateSettings(
    changes: import('@ultrahuman/core').AccountPreferences,
    expectedRevision = this.state.settingsRevision,
  ) {
    if (expectedRevision === undefined) {
      await this.settings()
      expectedRevision = this.state.settingsRevision
    }
    const doc = await this.api.patch<
      import('@ultrahuman/core').SettingsDocument
    >(url.settings(this.id), { changes, expectedRevision })
    this.acceptSettings(doc)
    return doc.settings
  }
  async sync(signal?: AbortSignal) {
    const previous = this.state.sync
    const sync = await this.api.get<SyncStatus>(url.sync(this.id), signal)
    if (this.state.sync === previous) this.store.setState({ sync })
  }
  private labelsLoaded = false
  private labelsRevision = 0
  async loadLabels(signal?: AbortSignal): Promise<void> {
    if (this.labelsLoaded) return
    const revision = this.labelsRevision
    const labels = await this.api.get<Label[]>(url.labels(this.id), signal)
    if (revision !== this.labelsRevision) return this.loadLabels(signal)
    if (this.labelsLoaded) return
    this.labelsLoaded = true
    this.store.setState({ labels })
  }
  // A server change or reconnect supersedes any older catalog read.
  refreshLabels() {
    this.labelsLoaded = false
    this.labelsRevision++
    this.api.invalidate(url.labels(this.id))
    return this.loadLabels()
  }
  // A background read can recur before its previous notification expires.
  // Keep its retry scoped to this resource, independent of user actions.
  backgroundRead(key: string, read: () => Promise<unknown>) {
    const notice = () => this.state.retryableErrors.find((e) => e.refreshKey === key)
    void read().then(
      () => {
        const previous = notice()
        if (previous) this.dismissError(previous.id)
      },
      () => {
        if (!navigator.onLine || notice()) return
        this.reportRetryableError(genericFailure, () => this.backgroundRead(key, read), 'Try Again', key)
      },
    )
  }
  reportRetryableError(
    message: string,
    retry: () => void,
    actionLabel = 'Retry',
    refreshKey?: string,
  ) {
    const failure = { id: crypto.randomUUID(), message, retry, actionLabel, refreshKey }
    this.store.setState((s) => ({
      retryableErrors: [...s.retryableErrors, failure],
    }))
    return failure.id
  }
  dismissError(id: string) {
    this.store.setState((s) => ({
      retryableErrors: s.retryableErrors.filter((f) => f.id !== id),
    }))
  }
  error = (e: unknown) => this.store.setState({ error: String(e) })
}
