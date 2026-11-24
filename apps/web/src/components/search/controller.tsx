import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useStore } from 'zustand'
import {
  AccountContext,
  useContactsAutocomplete,
  useLabels,
  useMailbox,
  useCatalog,
} from '../../data/hooks'
import { href, navigate, useRoute } from '../../data/router'
import {
  activeToken,
  scopeQuery,
  splitScope,
  suggestions,
  type Suggestion,
} from './model'
import { recordSearch, useHistory } from './history'

interface Options {
  children: ReactNode
  splitQuery?: string
  filter?: 'starred' | 'unread' | 'important'
  aiEnabled?: boolean
  onContactHighlight?: (email: string | null) => void
  onFocusResults?: () => void
}
function useController({
  splitQuery,
  filter,
  aiEnabled = false,
  onFocusResults,
  onContactHighlight,
}: Options) {
  const inputId = useId()
  const account = useContext(AccountContext),
    mailbox = useMailbox(account),
    route = useRoute()
  const active = route.kind === 'search',
    committed = active ? route.q : ''
  const index = 'accountIndex' in route ? route.accountIndex : 0
  const [draft, setDraft] = useState(committed),
    [editing, setEditing] = useState(false)
  const [position, setPosition] = useState<number | null>(null),
    [semantic, setSemantic] = useState(false)
  const [end, setEnd] = useState(true),
    [instant, setInstant] = useState(committed)
  const input = useRef<HTMLTextAreaElement>(null),
    accepted = useRef(''),
    pendingScope = useRef<string>()
  const labels = useLabels(account),
    contacts = useContactsAutocomplete(activeToken(draft).value)
  const { splits } = useCatalog(account)
  const historyItems = useHistory(account)
  const historyMode = active && !draft.trim() && !committed
  const entries = [...historyItems].sort(
    (a, b) =>
      a.type.localeCompare(b.type) || b.timestamp.localeCompare(a.timestamp),
  )
  const ai: Suggestion = { label: 'Ask AI', replacement: '', ai: true }
  const syntax = editing && end ? suggestions(draft, contacts, labels) : []
  const offerAI = aiEnabled && navigator.onLine
  const items: Suggestion[] = historyMode
    ? [
        ...(offerAI ? [ai] : []),
        ...entries.map((e) => {
          const contact =
            e.type === 'contact'
              ? contacts.find((c) => c.email === e.value)
              : undefined
          return {
            label: contact?.name ?? e.value,
            replacement: e.value,
            contact,
          }
        }),
      ]
    : [...(offerAI && editing && end && draft.trim() ? [ai] : []), ...syntax]
  const hovered = useRef(false)
  const selected =
    position ?? (historyMode ? -1 : syntax.length ? (offerAI ? 1 : 0) : -1)
  const current = items[selected]
  const highlightedEmail =
    current?.contact?.email ??
    (historyMode && entries[selected - (offerAI ? 1 : 0)]?.type === 'contact'
      ? current?.replacement
      : null) ??
    null
  useEffect(() => {
    onContactHighlight?.(highlightedEmail)
    return () => onContactHighlight?.(null)
  }, [onContactHighlight, highlightedEmail])
  const display = historyMode && current ? current.replacement : draft
  function writeRoute(q: string) {
    const next = { kind: 'search' as const, accountIndex: index, q }
    if (!active) {
      navigate(next)
      window.history.replaceState(
        { ...window.history.state, searchBack: true },
        '',
        href(next),
      )
    } else if (q !== committed) {
      window.history.replaceState(window.history.state, '', href(next))
      window.dispatchEvent(new Event('popstate'))
    }
  }
  useLayoutEffect(() => {
    setDraft(pendingScope.current ?? committed)
    pendingScope.current = undefined
    setPosition(null)
    setInstant(committed)
    setEditing(false)
    setSemantic(false)
  }, [active, committed, account])
  function focus() {
    if (!active) {
      const id = route.kind === 'list' ? route.listId : 'inbox'
      const split = splits.find((s) => 'split:' + s.id === id)
      pendingScope.current = scopeQuery(
        id,
        labels.find((l) => 'label:' + l.id === id)?.name,
        splitQuery ??
          (split &&
            splitScope(
              split.rule,
              labels,
              splits.map((s) => s.rule),
            )),
        filter,
      )
      writeRoute('')
    } else {
      setSemantic(false)
      input.current?.focus()
      input.current?.select()
    }
  }
  useLayoutEffect(() => {
    if (active && !semantic) input.current?.focus()
  }, [active, semantic])
  function setQuery(value: string) {
    const q = value
      .replace(/[\r\n]/g, ' ')
      .replace(/[‘’‚]/g, "'")
      .replace(/[“”„]/g, '"')
    if (!q.trim() && committed) writeRoute('')
    hovered.current = false
    setDraft(q)
    setEditing(true)
    setPosition(null)
    accepted.current = ''
  }
  const candidate =
    current && !current.ai && !historyMode
      ? activeToken(draft).prefix + current.replacement
      : draft
  const previewList = useStore(mailbox.store, (s) => s.searchPreview)
  const resultQuery =
    active && editing && previewList === `search:${candidate.trim()}`
      ? candidate.trim()
      : instant
  useEffect(() => {
    const bareModifier = /\b\w+:\s*$/
    if (
      !active || !editing || !draft.trim() ||
      bareModifier.test(draft) || bareModifier.test(candidate)
    ) {
      setInstant(editing ? '' : committed)
      return
    }
    const query = candidate.trim()
    const cached = mailbox.list(`search:${query}`)
    // Spec 07 §4: debounce backend search. A completed result page is local.
    if (cached.loaded && !cached.pending && !cached.partial && !cached.error) {
      setInstant(query)
      return
    }
    const local = new AbortController()
    // Spec 07 §4.9: display disk hits while the provider debounce runs.
    // A missed disk read falls through to the normal streamed search.
    void mailbox.previewSearch(query, local.signal).catch(() => {})
    const timer = setTimeout(() => {
      local.abort()
      mailbox.endSearchPreview(query, true)
      setInstant(query)
    }, 300)
    return () => {
      clearTimeout(timer)
      local.abort()
      mailbox.endSearchPreview(query, false)
    }
  }, [active, candidate, committed, draft, editing, mailbox])
  function close() {
    if (semantic) {
      setSemantic(false)
      return
    }
    if (window.history.state?.searchBack) window.history.back()
    else navigate({ kind: 'list', accountIndex: index, listId: 'inbox' })
  }
  function commit(value: string, focusList: boolean) {
    const trimmed = value.trim()
    const q = /["']/.test(trimmed)
      ? trimmed
      : trimmed.replace(/\B!\w+/g, (word) => '"' + word + '"')
    if (!q || !/[\p{L}\p{N}]/u.test(q) || /\b\w+:$/.test(q)) return
    if (
      focusList &&
      accepted.current &&
      accepted.current === q &&
      /^[^\s:]+@[^\s:]+$/.test(q)
    )
      recordSearch(account, q, 'contact')
    if (q !== committed) pendingScope.current = q === trimmed ? value : q
    mailbox.endSearchPreview(q, true)
    writeRoute(q)
    setDraft(value)
    setInstant(q)
    setEditing(false)
    setPosition(null)
    if (focusList) onFocusResults?.()
  }
  function choose(item: Suggestion | undefined, focusList = true) {
    if (item?.ai) {
      setSemantic(true)
      return
    }
    if (!item) {
      commit(draft, focusList)
      return
    }
    const q = historyMode
      ? item.replacement
      : activeToken(draft).prefix + item.replacement
    if (item.more) {
      setQuery(q)
      return
    }
    if (item.contact && !focusList) accepted.current = q
    commit(q + ' ', focusList)
  }
  function step(delta: number) {
    hovered.current = false
    const n = items.length
    if (!n) {
      if (delta > 0) onFocusResults?.()
      return
    }
    setPosition(
      historyMode
        ? ((selected + 1 + delta + n + 1) % (n + 1)) - 1
        : (selected + delta + n) % n,
    )
  }
  function toggleFilter(
    filter: 'unread' | 'starred' | 'important' | 'sh_no_reply',
  ) {
    const token = 'is:' + filter
    const pattern = new RegExp('(^|\\s)' + token + '(?=\\s|$)')
    const q = pattern.test(draft)
      ? draft.replace(pattern, '').trim()
      : [draft.trim(), token].filter(Boolean).join(' ')
    if (q) commit(q, false)
    else setQuery('')
  }
  return {
    inputId,
    toggleFilter,
    active,
    draft,
    display,
    input,
    setQuery,
    focus,
    clear: () => {
      setQuery('')
      input.current?.focus()
    },
    submit: (value?: string) =>
      value === undefined
        ? choose(
            current?.ai && hovered.current && draft.trim()
              ? undefined
              : current,
          )
        : commit(value, true),
    close,
    historyPrev: () => step(-1),
    historyNext: () => step(1),
    entries,
    historyMode,
    items,
    current,
    selected,
    hover: (i: number) => {
      hovered.current = true
      setPosition(i)
    },
    choose,
    setEnd,
    semantic,
    setSemantic,
    aiEnabled: offerAI,
    resultQuery,
    committed,
    escape: () => {
      if (!historyMode && items.length) {
        setEditing(false)
        setPosition(null)
      } else close()
    },
    recordResultOpen: () => {
      mailbox.endSearchPreview(resultQuery, true)
      recordSearch(account, resultQuery)
    },
  }
}
export type SearchController = ReturnType<typeof useController>
const Context = createContext<SearchController | null>(null)
export function SearchProvider(options: Options) {
  const controller = useController(options)
  return (
    <Context.Provider value={controller}>{options.children}</Context.Provider>
  )
}
export function useSearchController() {
  const c = useContext(Context)
  if (!c) throw Error('SearchProvider is required')
  return c
}
