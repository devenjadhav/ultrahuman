import { MessageBarProvider } from '@ultrahuman/ui'
import '@ultrahuman/ui/styles.css'
import { ThemeProvider } from '@ultrahuman/ui/theme'
import { useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore } from 'zustand'
import type { ListId } from '@ultrahuman/core'
import {
  AccountContext,
  DataContext,
  useAccounts,
  useThread,
} from '../../../data/hooks'
import { preferences } from '../../../data/preferences'
import { previewMailbox } from './fixture'
import type { Runtime } from '../../../data/runtime'
import { ListView, ListDialog } from '../ListView'
import { listTitle } from '../model'
import { Avatar } from '@ultrahuman/ui'
import './preview.css'

function Detail({
  id,
  accountId,
  back,
}: {
  id: string
  accountId: string
  back: () => void
}) {
  const t = useThread(accountId, id)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') back()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [back])
  return (
    <article className="Preview-detail">
      <button onClick={back}>Back to list</button>
      <h2>{t?.subject}</h2>
      {t?.messages?.map((m) => (
        <section key={m.id}>
          <strong>{m.from.name ?? m.from.email}</strong>
          <p>{m.bodyText ?? m.snippet}</p>
        </section>
      ))}
    </article>
  )
}
function Preview({ runtime }: { runtime: Runtime }) {
  const account = useAccounts()[0],
    theme = useStore(preferences, (s) => s.theme)
  const [list, setList] = useState<ListId>('inbox'),
    [thread, setThread] = useState(''),
    [dialog, setDialog] = useState<'folders' | 'search' | 'compose' | null>(
      null,
    ),
    [query, setQuery] = useState(''),
    [unreadMode, setUnreadMode] = useState(false)
  useEffect(() => runtime.start(false), [])
  function go(id: ListId) {
    setList(id)
    setThread('')
    setDialog(null)
  }
  if (!account) return <p>Loading conversations</p>
  return (
    <ThemeProvider setting={theme === 'snow' ? 'light' : 'dark'}>
      <AccountContext.Provider value={account.id}>
        {thread ? (
          <Detail
            id={thread}
            accountId={account.id}
            back={() => setThread('')}
          />
        ) : (
          <ListView
            accountId={account.id}
            listId={list}
            onSpotlight={() =>
              window.open(
                new URL('./inbox-zero.jpg', import.meta.url).href,
                '_blank',
                'noopener,noreferrer',
              )
            }
            backdropUrl={new URL('./inbox-zero.jpg', import.meta.url).href}
            unreadMode={unreadMode}
            localKeys={!dialog}
            onOpenThread={setThread}
            onListChange={go}
            onFolders={() => setDialog('folders')}
            onCompose={() => setDialog('compose')}
            onSearch={() => setDialog('search')}
          />
        )}
        {dialog && (
          <ListDialog
            title={
              dialog === 'folders'
                ? 'Folders'
                : dialog === 'compose'
                  ? 'Compose'
                  : 'Search'
            }
            close={() => setDialog(null)}
          >
            {dialog === 'folders' && (
              <>
                <div className="Preview-account">
                  <Avatar
                    small
                    fallback={{ initial: {} }}
                    name={account.displayName}
                    email={account.email}
                  />
                  {account.email}
                </div>
                {(
                  [
                    'inbox',
                    'starred',
                    'snoozed',
                    'done',
                    'drafts',
                    'sent',
                    'scheduled',
                    'reminders',
                    'spam',
                    'trash',
                    'all',
                    'search:planning',
                  ] as const
                ).map((id) => (
                  <button key={id} onClick={() => go(id)}>
                    {listTitle(id)}
                  </button>
                ))}
                <button
                  onClick={() => {
                    location.search =
                      location.search === '?empty' ? '' : 'empty'
                  }}
                >
                  {location.search === '?empty'
                    ? 'Return to demo mailbox'
                    : 'Preview Inbox Zero'}
                </button>
                <label>
                  <input
                    type="checkbox"
                    checked={unreadMode}
                    onChange={(e) => setUnreadMode(e.target.checked)}
                  />
                  Increase Unread Contrast
                </label>
                <button
                  onClick={() =>
                    preferences.setState({
                      theme: theme === 'snow' ? 'carbon' : 'snow',
                    })
                  }
                >
                  {theme === 'snow' ? 'Dark' : 'Light'} theme
                </button>
              </>
            )}
            {dialog === 'search' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  go(`search:${query}`)
                }}
              >
                <input
                  autoFocus
                  aria-label="Search mail"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button>Search</button>
              </form>
            )}
            {dialog === 'compose' && (
              <p>The compose editor opens here in the integrated app.</p>
            )}
          </ListDialog>
        )}
      </AccountContext.Provider>
    </ThemeProvider>
  )
}
const root = createRoot(document.getElementById('preview')!)
void previewMailbox(new URLSearchParams(location.search).has('empty'))
  .then((runtime) =>
    root.render(
      <DataContext.Provider value={runtime}>
        <MessageBarProvider>
          <Preview runtime={runtime} />
        </MessageBarProvider>
      </DataContext.Provider>,
    ),
  )
  .catch((error) => root.render(<p role="alert">{String(error)}</p>))
