import { MessageBarProvider, QueuedMessage } from '@ultrahuman/ui'
import '@ultrahuman/ui/styles.css'
import { ThemeProvider } from '@ultrahuman/ui/theme'
import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { ListId } from '@ultrahuman/core'
import { fakeServer } from '../../../data/dev/fakeServer'
import {
  AccountContext,
  DataContext,
  useAccounts,
  useErrorToast,
  useKeyboardCursor,
  useList,
  useMailbox,
  useSelection,
  useThread,
  useThreadRow,
} from '../../../data/hooks'
import { useRoute, parseRoute, closeThread } from '../../../data/router'
import { preferences } from '../../../data/preferences'
import {
  CommandSystemProvider,
  useCommand,
  useMouseCommand,
  useScope,
  onAppIntent,
} from '../../../commands/shortcuts'
import { Keys } from '../Key'
import './preview.css'
const runtime = fakeServer()
function Row({
  id,
  focused,
  selected,
  click,
}: {
  id: string
  focused: boolean
  selected: boolean
  click(): void
}) {
  const thread = useThreadRow(id)
  return (
    <button
      className="Preview-row"
      aria-current={focused || undefined}
      aria-pressed={selected}
      onClick={click}
    >
      <span>
        {selected
          ? '✓'
          : thread?.isStarred
            ? '★'
            : thread?.unreadCount
              ? '●'
              : ''}
      </span>
      <b>{thread?.participants[0]?.name ?? thread?.participants[0]?.email}</b>
      <span>{thread?.subject}</span>
      <span>{thread?.snippet}</span>
    </button>
  )
}
function List({ id }: { id: ListId }) {
  useScope('list')
  const mail = useMailbox(),
    list = useList(mail.id, id),
    cursor = useKeyboardCursor(id),
    selection = useSelection(id)
  return (
    <section>
      <h1>{id === 'inbox' ? 'Inbox' : id}</h1>
      {list.ids.map((tid, i) => (
        <Row
          key={tid}
          id={tid}
          focused={cursor.focus === i}
          selected={selection.selected.has(tid)}
          click={() => cursor.setFocus(i)}
        />
      ))}
      {list.loaded && !list.ids.length && <p>No conversations</p>}
      {list.cursor && (
        <button onClick={list.loadMore}>More conversations</button>
      )}
    </section>
  )
}
function Thread({ id }: { id: string }) {
  useScope('thread')
  const t = useThread(useMailbox().id, id)
  return (
    <section>
      <button onClick={closeThread}>Back</button>
      <h1>{t?.subject}</h1>
      {t?.messages?.map((m) => (
        <article key={m.id}>
          <strong>{m.from.name ?? m.from.email}</strong>
          <p>{m.bodyText ?? m.snippet}</p>
        </article>
      ))}
    </section>
  )
}
function Toolbar() {
  const palette = useCommand('COMMAND_PALETTE'),
    help = useCommand('SHORTCUTS_HELP'),
    theme = useCommand('TOGGLE_THEME'),
    move = useMouseCommand('MOVE')
  return (
    <nav>
      <button onClick={() => palette()}>
        Superhuman Command <Keys combo="mod+k" />
      </button>
      <button onClick={() => help()}>
        Shortcuts <Keys combo="?" />
      </button>
      <button onClick={() => move()}>Move</button>
      <button onClick={() => theme()}>Toggle Theme</button>
    </nav>
  )
}
function Preview() {
  const accounts = useAccounts(),
    route = useRoute(),
    theme = useStore(preferences, (s) => s.theme)
  const [intent, setIntent] = useState('')
  useEffect(() => runtime.start(false), [])
  useEffect(() => onAppIntent((i) => setIntent(i.id)), [])
  const account = accounts['accountIndex' in route ? route.accountIndex : 0]
  if (!account) return <p>Loading inbox…</p>
  const background =
    route.kind === 'thread' && history.state?.background
      ? parseRoute(history.state.background)
      : route
  const listId =
    background.kind === 'list'
      ? background.listId
      : background.kind === 'search'
        ? (`search:${background.q}` as const)
        : 'inbox'
  return (
    <ThemeProvider setting={theme === 'snow' ? 'light' : 'dark'}>
      <AccountContext.Provider value={account.id}>
        <CommandSystemProvider listId={listId} key={account.id}>
          <div className="Preview-shell">
            <header>
              <strong>Ultrahuman</strong>
              <span>{account.email}</span>
            </header>
            <Toolbar />
            {route.kind === 'thread' ? (
              <Thread id={route.threadId} />
            ) : (
              <List id={listId} />
            )}
            <footer aria-live="polite">
              {intent.replaceAll('_', ' ')}
              <ErrorToast />
            </footer>
          </div>
        </CommandSystemProvider>
      </AccountContext.Provider>
    </ThemeProvider>
  )
}
function ErrorToast() {
  const { error, dismiss } = useErrorToast()
  return error ? (
    <QueuedMessage type="error" duration={0} onClose={dismiss}>
      {error}
    </QueuedMessage>
  ) : null
}
createRoot(document.getElementById('superhuman')!).render(
  <DataContext.Provider value={runtime}>
    <MessageBarProvider>
      <Preview />
    </MessageBarProvider>
  </DataContext.Provider>,
)
