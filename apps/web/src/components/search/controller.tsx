import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  AccountContext,
  useContactsAutocomplete,
  useLabels,
} from '../../data/hooks'
import { href, navigate, useRoute } from '../../data/router'
import { activeToken, scopeQuery, suggestions, type Suggestion } from './model'
import { recordSearch, useHistory } from './history'

interface Options {
  children: ReactNode
  splitQuery?: string
  filter?: 'starred' | 'unread' | 'important'
  aiEnabled?: boolean
  onFocusResults?: () => void
}
function useController({
  splitQuery,
  filter,
  aiEnabled = false,
  onFocusResults,
}: Options) {
  const account = useContext(AccountContext),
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
        ...entries.map((e) => ({ label: e.value, replacement: e.value })),
      ]
    : [...(offerAI && editing && end && draft.trim() ? [ai] : []), ...syntax]
  const selected =
    position ?? (historyMode ? -1 : syntax.length ? (offerAI ? 1 : 0) : -1)
  const current = items[selected]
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
      pendingScope.current = scopeQuery(
        id,
        labels.find((l) => 'label:' + l.id === id)?.name,
        splitQuery,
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
    setDraft(q)
    setEditing(true)
    setPosition(null)
    accepted.current = ''
  }
  const candidate =
    current && !current.ai && !historyMode
      ? activeToken(draft).prefix + current.replacement
      : draft
  useEffect(() => {
    if (!editing || !draft.trim() || /\b\w+:\s*$/.test(draft)) {
      setInstant(editing ? '' : committed)
      return
    }
    const timer = setTimeout(() => setInstant(candidate.trim()), 300)
    return () => clearTimeout(timer)
  }, [candidate, committed, draft, editing])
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
      value === undefined ? choose(current) : commit(value, true),
    close,
    historyPrev: () => step(-1),
    historyNext: () => step(1),
    entries,
    historyMode,
    items,
    current,
    selected,
    setPosition,
    choose,
    setEnd,
    semantic,
    setSemantic,
    aiEnabled: offerAI,
    resultQuery: instant,
    committed,
    escape: () => {
      if (!historyMode && items.length) {
        setEditing(false)
        setPosition(null)
      } else close()
    },
    recordResultOpen: () => recordSearch(account, instant),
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
