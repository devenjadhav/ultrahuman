// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { parse } from '@ultrahuman/core/search'
import { fakeServer } from '../../data/dev/fakeServer'
import { AccountContext, DataContext } from '../../data/hooks'
import { preferences } from '../../data/preferences'
import {
  SearchProvider,
  useSearchController,
  type SearchController,
} from './controller'
import { SearchBar } from './SearchBar'
import { useHistory, recordSearch } from './history'
import {
  highlightTerms,
  scopeQuery,
  queryChips,
  chipsToQuery,
  suggestions,
} from './model'
import { SearchResultHeader } from './results'
import { searchShortcut } from './preview/shortcut'

const defaults = preferences.getState()
beforeEach(() => {
  history.replaceState({}, '', '/0/inbox')
  preferences.setState(defaults, true)
})
afterEach(cleanup)
let c: SearchController
function Surface() {
  c = useSearchController()
  return <SearchBar />
}
function mount(aiEnabled = false, runtime = fakeServer()) {
  render(
    <DataContext.Provider value={runtime}>
      <AccountContext.Provider value="demo">
        <SearchProvider aiEnabled={aiEnabled}>
          <Surface />
        </SearchProvider>
      </AccountContext.Provider>
    </DataContext.Provider>,
  )
  act(() => c.focus())
  return screen.getByRole('textbox', { name: 'Search' }) as HTMLTextAreaElement
}
it('round trips structured chips without losing boolean grouping or quoted fields', () => {
  const q = 'from:mina (subject:"ship today" OR -label:"Work Team")'
  expect(parse(chipsToQuery(queryChips(q)))).toEqual(parse(q))
  expect(queryChips('from:')).toEqual([])
})
it('completes operator prefixes and their values', () => {
  for (const [q, value] of [
    ['bef', 'before:'],
    ['aft', 'after:'],
    ['fr', 'from:'],
    ['to:', 'to:me'],
    ['has:', 'has:attachment'],
    ['is:un', 'is:unread'],
    ['in:', 'in:sent'],
    ['lab', 'label:'],
  ] as const)
    expect(suggestions(q, [], []).map((s) => s.replacement)).toContain(value)
})
it('pre-fills label, split, done and filter scopes', () => {
  expect(scopeQuery('label:42', 'Client Calls')).toBe('in:"Client Calls" ')
  expect(scopeQuery('split:a', undefined, 'from:me', 'unread')).toBe(
    'from:me is:unread ',
  )
  expect(scopeQuery('done')).toBe('-in:inbox ')
})
it('highlights whole positive terms and treats markup and metacharacters as text', () => {
  const parts = highlightTerms(
    '<b>C++</b> desk desktops RED fox hidden',
    'subject:"red fox" desk "C++" -hidden in:inbox',
  )
  expect(parts.filter((p) => p.matched).map((p) => p.text)).toEqual([
    'C++',
    'desk',
    'RED fox',
  ])
  expect(parts.map((p) => p.text).join('')).toBe(
    '<b>C++</b> desk desktops RED fox hidden',
  )
})
it('retains the newest 15 per mailbox and dedupes value/type', () => {
  for (let i = 0; i < 17; i++)
    recordSearch('demo', 'q' + i, 'query', new Date(i).toISOString())
  recordSearch('demo', ' q2 ', 'query', new Date(20).toISOString())
  recordSearch('demo', 'q2', 'query', new Date(1).toISOString())
  recordSearch('other', 'private')
  let entries: ReturnType<typeof useHistory> = []
  function Read() {
    entries = useHistory('demo')
    return null
  }
  render(<Read />)
  expect(entries).toHaveLength(15)
  expect(entries[0]?.value).toBe('q2')
  expect(entries.map((e) => e.value)).not.toContain('q1')
  expect(entries.filter((e) => e.value === 'q2')).toHaveLength(1)
})
it('accepts keyboard completion, submits, clears and restores the starting list', async () => {
  history.replaceState({}, '', '/0/list/sent')
  const box = mount()
  expect(box.value).toBe('in:sent ')
  fireEvent.change(box, { target: { value: 'fr' } })
  fireEvent.keyDown(box, { key: 'Tab' })
  expect(box.value).toBe('from:')
  fireEvent.change(box, { target: { value: 'is:' } })
  fireEvent.keyDown(box, { key: 'ArrowDown' })
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(c.committed).toBe('is:starred')
  expect(location.search).toBe('?q=is%3Astarred')
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(box.value).toBe('')
  fireEvent.change(box, { target: { value: 'ha' } })
  fireEvent.keyDown(box, { key: 'Escape' })
  expect(screen.queryByRole('option')).toBeNull()
  expect(box.value).toBe('ha')
  fireEvent.keyDown(box, { key: 'Escape' })
  await waitFor(() => expect(location.pathname).toBe('/0/list/sent'))
})
it('only skips the backend debounce for completed results in the active mailbox', async () => {
  const runtime = fakeServer()
  const mailbox = runtime.mailbox('demo')
  mailbox.patch('search:planning', { loaded: true, pages: 1 })
  mailbox.patch('search:absent', { loaded: true, pages: 1, total: 0 })
  mailbox.patch('search:pending', { loaded: true, partial: true })
  runtime.mailbox('other').patch('search:private', { loaded: true, pages: 1 })
  const input = mount(false, runtime)
  const type = (value: string) => fireEvent.change(input, { target: { value } })
  type('planning')
  expect(c.resultQuery).toBe('planning')
  type('pending')
  expect(c.resultQuery).toBe('planning')
  type('private')
  expect(c.resultQuery).toBe('planning')
  type('absent')
  expect(c.resultQuery).toBe('absent')
  type('from:')
  expect(c.resultQuery).toBe('')
  type('cold')
  expect(c.resultQuery).toBe('')
  await waitFor(() => expect(c.resultQuery).toBe('cold'))
})
it('discards superseded disk hits and preserves the selected query on submit', async () => {
  const runtime = fakeServer()
  const mailbox = runtime.mailbox('demo')
  const input = mount(false, runtime)
  const type = (value: string) => fireEvent.change(input, { target: { value } })

  type('quarterly')
  await waitFor(() => expect(mailbox.state.searchPreview).toBe('search:quarterly'))
  expect(c.resultQuery).toBe('quarterly')
  expect(mailbox.list('search:quarterly')).toMatchObject({ partial: true, pages: 0 })
  type('fro')
  expect(c.current?.replacement).toBe('from:')
  expect(mailbox.state.searchPreview).toBeUndefined()
  expect(mailbox.state.lists['search:quarterly']).toBeUndefined()
  await act(() => new Promise(resolve => setTimeout(resolve, 350)))
  expect(c.resultQuery).toBe('')
  expect(mailbox.state.lists['search:from:']).toBeUndefined()

  type('quarterly')
  await waitFor(() => expect(mailbox.state.searchPreview).toBe('search:quarterly'))
  const ids = mailbox.list('search:quarterly').ids
  expect(ids.length).toBeGreaterThan(0)
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(c.committed).toBe('quarterly')
  expect(mailbox.state.searchPreview).toBeUndefined()
  expect(mailbox.list('search:quarterly').ids).toEqual(ids)
})
it('loads matching contacts and accepts a name as an address', async () => {
  const box = mount()
  fireEvent.change(box, { target: { value: 'from:mina' } })
  await screen.findByRole('option', { name: /Mina Patel/ })
  fireEvent.keyDown(box, { key: 'ArrowRight' })
  expect(box.value).toBe('from:mina.patel@example.org ')
})
it('navigates history, records result opens, and opens the AI entry', () => {
  recordSearch('demo', 'coffee')
  const box = mount(true)
  act(() => c.historyPrev())
  expect(box.value).toBe('coffee')
  act(() => c.historyNext())
  expect(box.value).toBe('')
  act(() => c.setQuery('new query'))
  act(() => c.submit())
  expect(c.entries).toHaveLength(1)
  act(() => c.recordResultOpen())
  expect(c.entries[0]?.value).toBe('new query')
  fireEvent.keyDown(box, { key: 'Enter', shiftKey: true })
  fireEvent.keyDown(screen.getByPlaceholderText('Ask a question'), {
    key: 'Escape',
  })
  expect(screen.getByRole('textbox', { name: 'Search' })).toBe(
    document.activeElement,
  )
})
it('focuses with the preview slash binding and preserves typed slashes', () => {
  const box = mount()
  box.blur()
  const shortcut = (e: KeyboardEvent) => searchShortcut(e, c.focus)
  window.addEventListener('keydown', shortcut)
  try {
    fireEvent.keyDown(document.body, { key: '/' })
    expect(document.activeElement).toBe(box)
    expect(fireEvent.keyDown(box, { key: '/' })).toBe(true)
  } finally {
    window.removeEventListener('keydown', shortcut)
  }
})
it('waits for provider completion before displaying the empty state', () => {
  const props = { query: 'absent', total: 0, pending: false, loaded: true }
  const r = render(<SearchResultHeader {...props} partial />)
  expect(screen.queryByText('No conversations found.')).toBeNull()
  screen.getByText('Searching Gmail…')
  r.rerender(<SearchResultHeader {...props} />)
  screen.getByText('No conversations found.')
})

it('preserves an accepted chip when continuing to type and highlights label suggestions', async () => {
  const box = mount()
  fireEvent.change(box, { target: { value: 'label:wo' } })
  await screen.findByRole('option', { name: /Work/i })
  fireEvent.keyDown(box, { key: 'Tab' })
  expect(box.value).toBe('label:Work ')
  fireEvent.change(box, { target: { value: box.value + 'before:2026/11/23' } })
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(c.committed).toBe('label:Work before:2026/11/23')
})
it('keeps contact history separate and does not enter history for an uncommitted query', async () => {
  const box = mount()
  fireEvent.change(box, { target: { value: 'mina' } })
  await screen.findByRole('option', { name: /Mina Patel/ })
  fireEvent.keyDown(box, { key: 'Tab' })
  expect(c.entries).toEqual([])
  fireEvent.keyDown(box, { key: 'Enter' })
  expect(c.entries[0]).toMatchObject({
    type: 'contact',
    value: 'mina.patel@example.org',
  })
})
