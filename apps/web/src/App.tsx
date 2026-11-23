import { useEffect, useRef } from 'react'
import { useStore } from 'zustand'
import type { ListId } from '@ultrahuman/core'
import {
  AccountContext,
  DataContext,
  useAccounts,
  useList,
  useThread,
  useMessageBody,
  useErrorToast,
  useThreadRow,
  useMailbox,
} from './data/hooks'
import { navigate, parseRoute, useRoute, closeThread } from './data/router'
import { preferences } from './data/preferences'
import type { Runtime } from './data/runtime'
function Body({ id }: { id: string }) {
  const m = useMessageBody(id)
  return (
    <article>
      <strong>{m?.from.email}</strong>
      <pre>{m?.bodyText ?? m?.snippet}</pre>
    </article>
  )
}
function Detail({ account, id }: { account: string; id: string }) {
  const t = useThread(account, id)
  return (
    <section>
      <button onClick={closeThread}>Back to list</button>
      <h2>{t?.subject}</h2>
      {t?.messages?.map((m) => (
        <Body key={m.id} id={m.id} />
      ))}
    </section>
  )
}
function Row({ id, index }: { id: string; index: number }) {
  const t = useThreadRow(id)
  return (
    <li>
      <button
        onClick={() =>
          navigate({ kind: 'thread', accountIndex: index, threadId: id })
        }
      >
        {t?.subject ?? id}
      </button>
    </li>
  )
}
function List({ id, index }: { id: ListId; index: number }) {
  const b = useMailbox(),
    l = useList(b.id, id),
    ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = b.list(id).anchor
  }, [id, b, l.loaded])
  useEffect(() => {
    preferences.setState((s) => ({ lastLists: { ...s.lastLists, [b.id]: id } }))
  }, [id, b])
  return (
    <div
      ref={ref}
      style={{ maxHeight: '55vh', overflow: 'auto' }}
      onScroll={(e) => {
        l.setAnchor(e.currentTarget.scrollTop)
      }}
    >
      <h2>{id}</h2>
      {l.error && (
        <p role="alert">
          {l.error} <button onClick={l.refresh}>Retry</button>
        </p>
      )}
      <ol>
        {l.ids.map((t) => (
          <Row key={t} id={t} index={index} />
        ))}
      </ol>
      {l.cursor && <button onClick={l.loadMore}>More threads</button>}
    </div>
  )
}
function Toast() {
  const { error, dismiss } = useErrorToast()
  return error ? (
    <aside role="alert">
      {error} <button onClick={dismiss}>Dismiss</button>
    </aside>
  ) : null
}
function Shell({ runtime }: { runtime: Runtime }) {
  const accounts = useAccounts(),
    route = useRoute(),
    error = useStore(runtime.accounts, (s) => s.error)
  const index = 'accountIndex' in route ? route.accountIndex : 0,
    a = accounts[index]
  if (!a)
    return (
      <p>
        {error ??
          (accounts.length
            ? 'Unknown account'
            : 'Waiting for a connected account…')}
      </p>
    )
  const background =
    route.kind === 'thread' && history.state?.background
      ? parseRoute(history.state.background)
      : route
  const listId =
    (location.pathname === '/' || (route.kind === 'thread' && history.state?.background === '/'))
      ? (preferences.getState().lastLists[a.id] ?? 'inbox')
      : background.kind === 'list'
        ? background.listId
        : background.kind === 'search'
          ? (`search:${background.q}` as const)
          : 'inbox'
  return (
    <AccountContext.Provider value={a.id}>
      <header>{a.email}</header>
      <nav>
        {(['inbox', 'starred', 'done', 'sent', 'all'] as const).map((l) => (
          <button
            key={l}
            onClick={() =>
              navigate({ kind: 'list', accountIndex: index, listId: l })
            }
          >
            {l}
          </button>
        ))}
      </nav>
      {(route.kind === 'list' || route.kind === 'search' || route.kind === 'thread') && (
        <div hidden={route.kind === 'thread'}>
          <List id={listId} index={index} />
        </div>
      )}
      {route.kind === 'thread' && <Detail account={a.id} id={route.threadId} />}
      {(route.kind === 'settings' || route.kind === 'calendar' || route.kind === 'compose') && <p>{route.kind}</p>}
      <Toast />
    </AccountContext.Provider>
  )
}
export function App({ runtime, live }: { runtime: Runtime; live: boolean }) {
  const theme = useStore(preferences, (s) => s.theme)
  useEffect(() => runtime.start(live), [runtime, live])
  useEffect(() => {
    document.body.classList.remove(
      'Theme-snow',
      'Theme-carbon',
      'Theme-light',
      'Theme-dark',
    )
    document.body.classList.add(
      ...(theme === 'carbon'
        ? ['Theme-carbon', 'Theme-dark']
        : ['Theme-snow', 'Theme-light']),
    )
  }, [theme])
  return (
    <DataContext.Provider value={runtime}>
      <main style={{ fontFamily: 'monospace' }}>
        <Shell runtime={runtime} />
      </main>
    </DataContext.Provider>
  )
}
