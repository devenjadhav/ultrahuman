import { MessageBarProvider } from '@ultrahuman/ui'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useStore } from 'zustand'
import type { Account, ListId } from '@ultrahuman/core'
import { FirstRunGate } from './components/onboarding'
import { settings, useSettings } from './components/settings/store'
import { migrateAppearance } from './shell/adapters/settings'
import { AccountChooser } from './views/SettingsView'
import { nativeApi } from './shell/platform'
import { CommandSystemProvider } from './commands/shortcuts'
import { AccountContext, DataContext, useAccounts, useSyncStatus } from './data/hooks'
import { preferences } from './data/preferences'
import { href, parseRoute, useRoute } from './data/router'
import type { Runtime } from './data/runtime'
import { SearchProvider, useSearchController } from './components/search'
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
  const offline = useSyncStatus().phase === 'offline'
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
  const previousList = useRef(listId)
  if (route.kind !== 'settings' && route.kind !== 'calendar')
    previousList.current = listId
  const backgroundList = previousList.current
  const [draftId, setDraftId] = useState<string>()
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  return (
    <MessageBarProvider statusBarVisible={offline}>
      <div className="shell-host" ref={setHost} />
      {host && (
        <Layer target="modal">
          <CommandSystemProvider
            disabled={route.kind === 'settings'}
            listId={backgroundList}
            draftId={draftId}
          >
            {createPortal(
              <Workspace
                {...{
                  account,
                  index,
                  listId: backgroundList,
                  offline,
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
    </MessageBarProvider>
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
  useSettings('')
  useLayoutEffect(() => migrateAppearance(accounts), [accounts])
  const visible = settings.visibleAccounts(accounts)
  const ready = initial.current !== accounts || accounts.length > 0
  const [choose, setChoose] = useState(
    () =>
      initialAccountId === null &&
      !!nativeApi() &&
      !windowDraft &&
      new URLSearchParams(location.search).get('addAccount') === '1',
  )
  const previous =
    route.kind === 'settings' && history.state?.settingsBackground
      ? parseRoute(history.state.settingsBackground)
      : route
  const requested =
    bootId ??
    ('accountIndex' in previous
      ? accounts[previous.accountIndex]?.id
      : (history.state?.accountId ?? last.current))
  const account = visible.find((a) => a.id === requested) ?? visible[0]
  const index = accounts.findIndex((a) => a.id === account?.id)
  useLayoutEffect(() => {
    if (!account) {
      if (ready) {
        setChoose(false)
        if (route.kind === 'settings') {
          history.replaceState({}, '', '/')
          window.dispatchEvent(new Event('popstate'))
        }
        document.title = 'Ultrahuman'
        void nativeApi()?.setTabTitle('Ultrahuman').catch(console.error)
        void nativeApi()?.setBadge('').catch(console.error)
      }
      return
    }
    if (choose) return
    if (requested && requested !== account.id) {
      history.replaceState(
        { accountId: account.id },
        '',
        href({ kind: 'list', accountIndex: index, listId: 'inbox' }),
      )
      window.dispatchEvent(new Event('popstate'))
      setBootId(null)
      return
    }
    last.current = account.id
    if (windowDraft && route.kind !== 'compose' && route.kind !== 'settings') {
      const url = new URL(
        href({ kind: 'compose', draftId: windowDraft }),
        location.origin,
      )
      url.searchParams.set('compose', '1')
      url.searchParams.set('accountId', account.id)
      history.replaceState({ ...history.state, accountId: account.id }, '', url)
      window.dispatchEvent(new Event('popstate'))
    } else if ('accountIndex' in route && route.accountIndex !== index) {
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
  }, [account, index, bootId, route, windowDraft, requested, ready, choose])
  if (error && !accounts.length)
    return (
      <p role="alert">
        {error} <button onClick={runtime.loadAccounts}>Retry</button>
      </p>
    )
  return (
    <FirstRunGate ready={ready}>
      {account &&
        (choose ? (
          <AccountChooser
            fallback={account}
            select={(a) => {
              setChoose(false)
              setBootId(a.id)
              history.replaceState(
                { accountId: a.id },
                '',
                href({
                  kind: 'list',
                  accountIndex: accounts.findIndex((x) => x.id === a.id),
                  listId: 'inbox',
                }),
              )
              window.dispatchEvent(new Event('popstate'))
            }}
          />
        ) : (
          <AccountContext.Provider key={account.id} value={account.id}>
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
          </AccountContext.Provider>
        ))}{' '}
    </FirstRunGate>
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
  useEffect(() => runtime.start(live), [runtime, live])
  return (
    <DataContext.Provider value={runtime}>
      <Router {...{ runtime, initialAccountId }} />
    </DataContext.Provider>
  )
}
