import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  useRef,
} from 'react'
import { useStore } from 'zustand'
import type {
  Contact,
  Draft,
  ListId,
  Message,
  Snippet,
  SplitInbox,
} from '@ultrahuman/core'
import type { Runtime } from '../runtime'
import { endpoints as url } from '../api/endpoints'
import type { Mailbox } from '../store'
export const DataContext = createContext<Runtime | null>(null),
  AccountContext = createContext('')
export function useRuntime() {
  const r = useContext(DataContext)
  if (!r) throw Error('Missing DataContext')
  return r
}
export function useMailbox(accountId?: string) {
  const active = useContext(AccountContext)
  return useRuntime().mailbox(accountId ?? active)
}
export function useAccounts() {
  return useStore(useRuntime().accounts, (s) => s.items)
}
function useRequest(
  work: (signal: AbortSignal) => Promise<unknown>,
  box: Mailbox,
) {
  useEffect(() => {
    const c = new AbortController()
    const read = () => {
      void work(c.signal).catch(() => {
        if (c.signal.aborted) return
        if (navigator.onLine) box.error('Sorry! Something went wrong.')
        else window.addEventListener('online', read, { once: true })
      })
    }
    read()
    return () => {
      c.abort()
      window.removeEventListener('online', read)
    }
  }, [work, box])
}
export function useLabels(a: string) {
  const b = useMailbox(a)
  useRequest(
    useCallback(
      async (signal) => {
        b.store.setState({ labels: await b.api.get(url.labels(a), signal) })
      },
      [a, b],
    ),
    b,
  )
  return useStore(b.store, (s) => s.labels)
}
export function useCatalog(a: string) {
  const b = useMailbox(a)
  useRequest(
    useCallback((signal) => b.catalog(signal), [b]),
    b,
  )
  return {
    loading: useStore(b.store, (s) => s.catalogLoading),
    ready: useStore(b.store, (s) => s.catalogReady),
    error: useStore(b.store, (s) => s.catalogError),
    splits: useStore(b.store, (s) => s.splits),
    snippets: useStore(b.store, (s) => s.snippets),
  }
}
export function useList(a: string, l: ListId) {
  const b = useMailbox(a)
  const preview = useStore(b.store, (s) => s.searchPreview === l)
  const owner = useRef<AbortController>()
  useEffect(() => {
    const c = new AbortController()
    owner.current = c
    if (!preview) void b.load(l, 'first', c.signal)
    return () => c.abort()
  }, [b, l, preview])
  const list = useStore(b.store, () => b.list(l))
  const actions = useMemo(
    () => ({
      getThreadAt: (i: number) => b.state.threads[b.list(l).ids[i] ?? ''],
      loadMore: () => b.load(l, 'more', owner.current?.signal),
      refresh: () => b.load(l, 'refresh', owner.current?.signal),
      setViewport: (start: number, end: number) =>
        b.patch(l, { viewport: { start, end } }),
      setAnchor: (anchor: number) => b.patch(l, { anchor }),
      onRangeEnd: (i: number) => {
        if (i >= b.list(l).ids.length - 5)
          void b.load(l, 'more', owner.current?.signal)
      },
    }),
    [b, l],
  )
  return { ...list, ...actions }
}
export function useThreadRow(id: string, accountId?: string) {
  return useStore(useMailbox(accountId).store, (s) => s.threads[id])
}
export function useThread(
  a: string,
  id: string,
  markRead?: boolean,
): ReturnType<typeof useThreadRow>
export function useThread(
  a: string,
  id: string,
  markRead: boolean | undefined,
  withStatus: true,
  attempt?: number,
): {
  thread: ReturnType<typeof useThreadRow>
  loading: boolean
  error?: { status?: number; message: string }
}
export function useThread(
  a: string,
  id: string,
  markRead: boolean = true,
  withStatus: boolean = false,
  attempt = 0,
):
  | ReturnType<typeof useThreadRow>
  | {
      thread: ReturnType<typeof useThreadRow>
      loading: boolean
      error?: { status?: number; message: string }
    } {
  const b = useMailbox(a),
    runtime = useRuntime()
  const state = useStore(b.store, (s) => s.details[id])
  useLayoutEffect(() => {
    const c = new AbortController()
    void b.detail(id, c.signal).catch(() => {})
    return () => c.abort()
  }, [b, id, attempt])
  const t = useThreadRow(id, a)
  useEffect(() => {
    if (markRead && t?.messages && t.unreadCount)
      runtime.modifiers.dispatchModifier({
        type: 'markRead',
        accountId: a,
        threadIds: [id],
        read: true,
      })
  }, [markRead, id, a, !!t?.messages, runtime])
  return withStatus
    ? { thread: t, loading: state?.loading ?? true, error: state?.error }
    : t
}
export function useMessageBody(id: string) {
  const b = useMailbox(),
    m = useStore(b.store, (s) => s.messages[id])
  const missing =
    m && m.bodyText === undefined && m.bodyHtml === undefined
      ? m.threadId
      : undefined
  useRequest(
    useCallback(
      async (signal) => {
        if (missing) await b.detail(missing, signal)
      },
      [b, missing],
    ),
    b,
  )
  return m
}
export function useSelection(l: ListId) {
  const b = useMailbox()
  const bulkTarget = useStore(b.store, () => b.list(l).bulkTarget)
  const selected = useStore(b.store, () => b.list(l).selected)
  const actions = useMemo(
    () => ({
      selectBulk: (
        target: Omit<
          import('@ultrahuman/core').BulkSelectionTarget,
          'listId'
        > = {},
      ) => b.selectBulk({ ...target, listId: l }),
      toggle: (id: string) => {
        const list = b.list(l)
        if (list.departing.has(id)) return
        const selected = new Set(list.selected)
        if (!selected.delete(id)) selected.add(id)
        const target = list.bulkTarget
        if (target) {
          const include = new Set(target.include),
            exclude = new Set(target.exclude)
          if (selected.has(id)) {
            exclude.delete(id)
            include.add(id)
          } else {
            include.delete(id)
            exclude.add(id)
          }
          b.patch(l, {
            bulkTarget: {
              ...target,
              include: [...include],
              exclude: [...exclude],
            },
            selected,
            selectionAnchor: id,
          })
        } else b.patch(l, { selected, selectionAnchor: id })
      },
      selectRange: (to: string) => {
        const list = b.list(l),
          from = list.ids.indexOf(
            list.selectionAnchor ?? list.ids[list.focus] ?? '',
          ),
          end = list.ids.indexOf(to)
        if (from < 0 || end < 0) return
        const selected = new Set(
          list.ids
            .slice(Math.min(from, end), Math.max(from, end) + 1)
            .filter((id) => !list.departing.has(id)),
        )
        b.patch(l, {
          bulkTarget: undefined,
          selected,
          selectionAnchor: list.ids[from],
        })
      },
      clear: () =>
        b.patch(l, {
          bulkTarget: undefined,
          selected: new Set(),
          selectionAnchor: undefined,
        }),
    }),
    [b, l],
  )
  return { selected, bulkTarget, ...actions }
}
export function useKeyboardCursor(l: ListId) {
  const b = useMailbox(),
    focus = useStore(b.store, () => b.list(l).focus)
  return {
    focus,
    setFocus: useCallback(
      (i: number) =>
        b.patch(l, {
          focus: Math.max(0, Math.min(i, b.list(l).ids.length - 1)),
        }),
      [b, l],
    ),
  }
}
function useDebounce(value: string) {
  const [current, set] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => set(value), 180)
    return () => clearTimeout(t)
  }, [value])
  return current
}
export function useSearch(q: string) {
  return useList(useMailbox().id, `search:${useDebounce(q)}`)
}
export function useContactProfile(email: string, accountId?: string) {
  const { bus } = useRuntime()
  const box = useMailbox(accountId)
  const address = email.trim().toLowerCase()
  const list = useList(box.id, `contact:${address}`)
  const [result, setResult] = useState<{
    box: Mailbox
    address: string
    profile?: import('@ultrahuman/core').ContactProfile
    error?: string
  }>()
  useEffect(() => {
    let controller: AbortController
    let timer: ReturnType<typeof setTimeout> | undefined
    const path = url.contact(box.id, address)
    const load = () => {
      controller?.abort()
      const c = (controller = new AbortController())
      void box.api
        .get<import('@ultrahuman/core').ContactProfile>(path, c.signal)
        .then(
          (profile) => {
            if (!c.signal.aborted) setResult({ box, address, profile })
          },
          (e) => {
            if (!c.signal.aborted)
              setResult({
                box,
                address,
                error: e.status === 404 ? undefined : String(e),
              })
          },
        )
    }
    load()
    const unsubscribe = bus.subscribe((event) => {
      if (event.type !== 'threads.changed' || event.accountId !== box.id) return
      clearTimeout(timer)
      timer = setTimeout(() => {
        box.api.invalidate(path)
        load()
      }, 100)
    })
    return () => {
      unsubscribe()
      clearTimeout(timer)
      controller?.abort()
    }
  }, [box, address, bus])
  const current =
    result?.box === box && result.address === address ? result : undefined
  const threads = useStore(box.store, (s) => s.threads)
  const recentThreads = list.ids.flatMap((id) =>
    threads[id] ? [threads[id]!] : [],
  )
  return {
    profile: current?.profile,
    contact: current?.profile?.contact,
    recentThreads,
    threadCount: list.total,
    lastInteractionAt:
      current?.profile?.contact.lastInteractionAt ??
      recentThreads[0]?.lastMessageAt,
    loading: !current,
    mailLoading: list.pending,
    error: current?.error ?? list.error,
    loadMore: list.loadMore,
    nextCursor: list.cursor,
  }
}
export function useContactsAutocomplete(q: string) {
  const b = useMailbox(),
    term = useDebounce(q),
    [result, set] = useState<Contact[]>([])
  useRequest(
    useCallback(
      async (signal) => {
        const contacts = await b.api.get<Contact[]>(
          url.contacts(b.id, term),
          signal,
        )
        b.store.setState({
          contacts: {
            ...b.state.contacts,
            ...Object.fromEntries(contacts.map((c) => [c.id, c])),
          },
        })
        set(contacts)
      },
      [b, term],
    ),
    b,
  )
  return result
}
export function useAccountPreferences(accountId?: string) {
  const box = useMailbox(accountId)
  useRequest(
    useCallback((signal) => box.settings(signal), [box]),
    box,
  )
  const settings = useStore(box.store, (s) => s.settings)
  const revision = useStore(box.store, (s) => s.settingsRevision)
  return {
    settings,
    revision,
    update: useCallback(
      (
        patch: import('@ultrahuman/core').AccountPreferences,
        expectedRevision?: number,
      ) => box.updateSettings(patch, expectedRevision),
      [box],
    ),
  }
}
function subscribeConnectivity(onChange: () => void) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}
export function useSyncStatus() {
  const box = useMailbox()
  useRequest(
    useCallback((signal) => box.sync(signal), [box]),
    box,
  )
  const sync = useStore(box.store, (s) => s.sync)
  const online = useSyncExternalStore(
    subscribeConnectivity,
    () => navigator.onLine,
  )
  return online ? sync : { ...sync, phase: 'offline' as const }
}
export function useUnreadCounts() {
  const b = useMailbox(),
    labels = useLabels(b.id),
    lists = useStore(b.store, (s) => s.lists)
  return useMemo(
    () => ({
      ...Object.fromEntries(labels.map((l) => [l.id, l.threadsUnread ?? 0])),
      ...Object.fromEntries(
        Object.entries(lists).map(([id, list]) => [id, list?.unreadCount ?? 0]),
      ),
    }),
    [labels, lists],
  )
}
export function useDispatchModifier() {
  return useRuntime().modifiers.dispatchModifier
}
// Per-mailbox writers survive component unmount and serialize saves of each draft.
type Writer = {
  timer?: ReturnType<typeof setTimeout>
  notice?: string
  tail?: Promise<string | undefined>
  settled?: Promise<boolean>
  dirty: boolean
  replacing?: Draft
}
const writers = new WeakMap<Mailbox, Map<string, Writer>>()
function draftWriter(b: Mailbox, id: string, modifiers: Runtime['modifiers']) {
  let group = writers.get(b)
  if (!group) {
    group = new Map()
    writers.set(b, group)
  }
  let writer = group.get(id)
  if (!writer) {
    writer = { dirty: false }
    group.set(id, writer)
  }
  const w = writer
  const clearNotice = () => {
    if (w.notice) b.dismissError(w.notice)
    w.notice = undefined
  }
  const flush = (): Promise<string | undefined> | undefined => {
    clearTimeout(w.timer)
    if (!w.dirty) return w.tail
    w.dirty = false
    const draft = b.state.drafts[id]
    w.tail = Promise.resolve(w.tail).then(() => {
      if (!draft || b.state.drafts[id] !== draft) return
      const ticket = modifiers.saveEditorDraft(draft, () => {
        // A late rejection must never replace a newer edit or revive a discarded draft.
        if (b.state.drafts[id] !== draft) return
        if (w.replacing === draft) return
        w.dirty = true
        clearNotice()
        w.notice = b.reportRetryableError(
          'Sorry! Failed to save draft.',
          () => void flush(),
          'Try Again',
        )
      })
      w.settled = ticket.settled
      void ticket.settled.then((ok) => {
        if (ok && b.state.drafts[id] === draft) clearNotice()
      })
      return ticket.submitted
    })
    return w.tail
  }
  return {
    flush,
    async saveReplacement(resubmit: boolean) {
      // Join an edited copy's autosave, including its debounce timer. A retry
      // of the unedited copy must resubmit it after a failed save or discard.
      if (!w.tail || resubmit) w.dirty = true
      w.replacing = b.state.drafts[id]
      clearNotice()
      try {
        await flush()
        return (await w.settled) === true
      } finally {
        w.replacing = undefined
      }
    },
    async flushForDiscard() {
      const original = b.state.drafts[id]
      await flush()
      await w.settled
      if (b.state.drafts[id] !== original) return false
      // Discard is still valid after a rejected save and supersedes its retry.
      clearNotice()
      return true
    },
    save: (d: Draft) => {
      if (d.accountId !== b.id || d.id !== id)
        throw Error('Draft identity mismatch')
      b.store.setState({
        drafts: { ...b.state.drafts, [id]: { ...d, updatedAt: Date.now() } },
      })
      w.dirty = true
      clearTimeout(w.timer)
      w.timer = setTimeout(flush, 400)
    },
  }
}
export function detachReplySubject(
  box: Mailbox,
  modifiers: Runtime['modifiers'],
  originalId: string,
  clone: Draft,
  onFailure: (message: string, retry: () => Promise<boolean>) => void,
) {
  const original = box.state.drafts[originalId]
  const reply = draftWriter(box, originalId, modifiers)
  const replacement = draftWriter(box, clone.id, modifiers)
  void reply.flush()
  // Keep the copy editable even if the provider rejects its first save.
  box.store.setState({ drafts: { ...box.state.drafts, [clone.id]: clone } })
  let attempted: Draft | undefined
  const persist = async (): Promise<boolean> => {
    const latest = box.state.drafts[clone.id]
    if (!latest || box.state.drafts[originalId] !== original) return false
    const resubmit = latest === attempted
    attempted = latest
    const failed = (message: string) => onFailure(message, persist)
    if (!(await replacement.saveReplacement(resubmit))) {
      if (box.state.drafts[clone.id]) failed('Sorry! Failed to save draft.')
      return false
    }
    if (box.state.drafts[originalId] !== original || !(await reply.flushForDiscard())) {
      failed('Sorry! Failed to discard draft.')
      return false
    }
    if (!box.state.drafts[clone.id] || box.state.drafts[originalId] !== original) return false
    return modifiers.discardEditorDraft(box.id, originalId, failed)
  }
  return persist()
}
export function useDraft(id: string) {
  const b = useMailbox(),
    { modifiers } = useRuntime(),
    draft = useStore(b.store, (s) => s.drafts[id])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    draft ? 'ready' : 'loading',
  )
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (b.state.drafts[id]) {
      setStatus('ready')
      return
    }
    const controller = new AbortController()
    setStatus('loading')
    void b.api.get<Draft[]>(url.drafts(b.id), controller.signal).then(
      (drafts) => {
        if (controller.signal.aborted) return
        const saved = drafts.find((item) => item.id === id)
        if (saved && !b.state.drafts[id])
          b.store.setState({ drafts: { ...b.state.drafts, [id]: saved } })
        setStatus('ready')
      },
      () => {
        if (!controller.signal.aborted) setStatus('error')
      },
    )
    return () => controller.abort()
  }, [b, id, attempt])
  const actions = useMemo(() => draftWriter(b, id, modifiers), [b, id, modifiers])
  useEffect(
    () => () => {
      void actions.flush()
    },
    [actions],
  )
  return { draft, status, retry: () => setAttempt((n) => n + 1), ...actions }
}
export function useErrorToast() {
  const b = useMailbox()
  return {
    error: useStore(b.store, (s) => s.error),
    dismiss: useCallback(() => b.store.setState({ error: undefined }), [b]),
  }
}
