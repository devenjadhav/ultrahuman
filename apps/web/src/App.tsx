import { MessageBarProvider } from '@ultrahuman/ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from 'zustand'
import type { Account, ListId } from '@ultrahuman/core'
import { ThemeProvider } from '@ultrahuman/ui/theme'
import { CommandSystemProvider } from './commands/shortcuts'
import { AccountContext, DataContext, useAccounts } from './data/hooks'
import { preferences } from './data/preferences'
import { href, parseRoute, useRoute } from './data/router'
import type { Runtime } from './data/runtime'
import { SearchProvider, useSearchController } from './components/search'
import { LoginView } from './views/LoginView'
import { appearance } from './shell/appearance'
import { Layer } from './shell/adapters/Layers'
import { Workspace } from './shell/Workspace'

function Mailbox({
  account,
  index,
  windowDraft,
  contactHighlight,
}: {
  account: Account
  index: number
  windowDraft: string | null
  contactHighlight: string | null
}) {
  const route = useRoute(),
    search = useSearchController()
  const background = history.state?.background ?? history.state?.composeFrom
  const origin =
    (route.kind === 'thread' || route.kind === 'compose') && background
      ? parseRoute(background)
      : route
  const listId: ListId = search.active
    ? `search:${search.resultQuery}`
    : origin.kind === 'search'
      ? `search:${origin.q}`
      : origin.kind === 'list' && location.pathname !== '/'
        ? origin.listId
        : (preferences.getState().lastLists[account.id] ?? 'inbox')
  const [draftId, setDraftId] = useState<string>()
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  return (
    <>
      <div className="shell-host" ref={setHost} />
      {host && (
        <Layer target="modal">
          <CommandSystemProvider listId={listId} draftId={draftId}>
            {createPortal(
              <Workspace
                {...{
                  account,
                  index,
                  listId,
                  windowDraft,
                  contactHighlight,
                  setDraftId,
                }}
              />,
              host,
            )}
          </CommandSystemProvider>
        </Layer>
      )}
    </>
  )
}
function Router({
  runtime,
  initialAccountId,
}: {
  runtime: Runtime
  initialAccountId?: string | null
}) {
  const accounts = useAccounts(),
    initial = useRef(accounts),
    route = useRoute()
  const error = useStore(runtime.accounts, (s) => s.error)
  const [bootId, setBootId] = useState(initialAccountId)
  const [contactHighlight, setContactHighlight] = useState<string | null>(null)
  const last = useRef(initialAccountId ?? '')
  const [windowDraft] = useState(() =>
    new URLSearchParams(location.search).get('compose') === '1'
      ? route.kind === 'compose'
        ? route.draftId
        : crypto.randomUUID()
      : null,
  )
  const saved = bootId ?? history.state?.accountId ?? last.current
  const bound = accounts.findIndex((a) => a.id === saved)
  const index =
    bootId || !('accountIndex' in route)
      ? Math.max(0, bound)
      : route.accountIndex
  const account = accounts[index]
  useLayoutEffect(() => {
    if (!account) return
    last.current = account.id
    if (windowDraft && route.kind !== 'compose') {
      const url = new URL(
        href({ kind: 'compose', draftId: windowDraft }),
        location.origin,
      )
      url.searchParams.set('compose', '1')
      url.searchParams.set('accountId', account.id)
      history.replaceState({ ...history.state, accountId: account.id }, '', url)
      window.dispatchEvent(new Event('popstate'))
    } else if (
      bootId &&
      'accountIndex' in route &&
      route.accountIndex !== index
    ) {
      history.replaceState(
        { ...history.state, accountId: account.id },
        '',
        href({ ...route, accountIndex: index }),
      )
      window.dispatchEvent(new Event('popstate'))
    }
    if (!('accountIndex' in route) && !history.state?.accountId)
      history.replaceState({ ...history.state, accountId: account.id }, '')
    setBootId(null)
  }, [account, index, bootId, route, windowDraft])
  if (!account) {
    if (error)
      return (
        <p role="alert">
          {error} <button onClick={runtime.loadAccounts}>Retry</button>
        </p>
      )
    if (initial.current === accounts && !accounts.length)
      return (
        <div className="MainContainer" role="status">
          Connecting…
        </div>
      )
    if (accounts.length) return <a href="/0/inbox">Open first mailbox</a>
    return <LoginView />
  }
  return (
    <AccountContext.Provider key={account.id} value={account.id}>
      <MessageBarProvider>
        <SearchProvider
          onContactHighlight={setContactHighlight}
          onFocusResults={() =>
            requestAnimationFrame(() =>
              document.querySelector<HTMLElement>('.ThreadList')?.focus(),
            )
          }
        >
          <Mailbox {...{ account, index, windowDraft, contactHighlight }} />
        </SearchProvider>
      </MessageBarProvider>
    </AccountContext.Provider>
  )
}
export function App({
  runtime,
  live,
  initialAccountId,
}: {
  runtime: Runtime
  live: boolean
  initialAccountId?: string | null
}) {
  const theme = useStore(preferences, appearance)
  useEffect(() => runtime.start(live), [runtime, live])
  return (
    <ThemeProvider setting={theme}>
      <DataContext.Provider value={runtime}>
        <Router {...{ runtime, initialAccountId }} />
      </DataContext.Provider>
    </ThemeProvider>
  )
}
