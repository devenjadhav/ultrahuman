import '@ultrahuman/ui/styles.css'
import { ThemeProvider } from '@ultrahuman/ui/theme'
import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore } from 'zustand'
import {
  AccountContext,
  DataContext,
  useAccounts,
  useSearch,
  useThreadRow,
} from '../../../data/hooks'
import { fakeServer } from '../../../data/dev/fakeServer'
import { preferences } from '../../../data/preferences'
import { useRoute } from '../../../data/router'
import {
  HighlightedText,
  SearchBar,
  SearchProvider,
  SearchResultHeader,
  useSearchController,
} from '..'
import './preview.css'
import { searchShortcut } from './shortcut'

const runtime = fakeServer()
function Row({ id, q }: { id: string; q: string }) {
  const row = useThreadRow(id),
    c = useSearchController()
  const [open, setOpen] = useState(false)
  if (!row) return null
  return (
    <article>
      <button
        onClick={() => {
          c.recordResultOpen()
          setOpen(!open)
        }}
        aria-expanded={open}
      >
        <strong>
          <HighlightedText text={row.subject} query={q} />
        </strong>{' '}
        <HighlightedText text={row.snippet} query={q} />
      </button>
      {open && (
        <p>
          {row.subject} · {row.messageCount} messages
        </p>
      )}
    </article>
  )
}
function Results({ q, partial }: { q: string; partial: boolean }) {
  const list = useSearch(q),
    c = useSearchController()
  return (
    <section
      tabIndex={-1}
      id="preview-results"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          c.focus()
        }
      }}
    >
      <SearchResultHeader query={q} {...list} partial={partial} />
      {list.error && (
        <p role="alert">
          {list.error}{' '}
          <button onClick={list.retryMore ? list.loadMore : list.refresh}>
            Retry
          </button>
        </p>
      )}
      {list.ids.map((id) => (
        <Row key={id} id={id} q={q} />
      ))}
      {list.cursor && (
        <button onClick={list.loadMore} disabled={list.pending}>
          Load more
        </button>
      )}
    </section>
  )
}
function Surface() {
  const c = useSearchController(),
    [partial, setPartial] = useState(false),
    theme = useStore(preferences, (s) => s.theme)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      c.focus()
    }
  }, [c])
  useEffect(() => {
    const shortcut = (e: KeyboardEvent) => searchShortcut(e, c.focus)
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [c])
  return (
    <ThemeProvider setting={theme === 'snow' ? 'light' : 'dark'}>
      <>
        <main>
          <SearchBar />
          {c.active && !c.semantic && c.resultQuery && (
            <Results key={c.resultQuery} q={c.resultQuery} partial={partial} />
          )}
        </main>
        <footer>
          <label>
            Theme{' '}
            <select
              value={theme}
              onChange={(e) =>
                preferences.setState({ theme: e.target.value as typeof theme })
              }
            >
              <option value="snow">Snow</option>
              <option value="carbon">Carbon</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={partial}
              onChange={(e) => setPartial(e.target.checked)}
            />{' '}
            Simulate partial results
          </label>
        </footer>
      </>
    </ThemeProvider>
  )
}
function Mailbox() {
  const accounts = useAccounts(),
    route = useRoute(),
    index = 'accountIndex' in route ? route.accountIndex : 0
  useEffect(() => runtime.start(false), [])
  const account = accounts[index]
  return account ? (
    <AccountContext.Provider value={account.id}>
      <SearchProvider
        aiEnabled
        onFocusResults={() =>
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLElement>(
                '#preview-results button, #preview-results',
              )
              ?.focus(),
          )
        }
      >
        <Surface />
      </SearchProvider>
    </AccountContext.Provider>
  ) : null
}
createRoot(document.getElementById('root')!).render(
  <DataContext.Provider value={runtime}>
    <Mailbox />
  </DataContext.Provider>,
)
