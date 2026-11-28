// @vitest-environment jsdom
import { useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { AccountContext, DataContext } from '../../data/hooks'
import { fakeServer } from '../../data/dev/fakeServer'
import { createDraft } from '../../components/compose/model'
import type { HelpFlags } from '../../components/shortcuts-help/groups'
import { navigate, parseRoute } from '../../data/router'
import { onAppIntent } from '../intents'
import {
  CommandSystemProvider,
  useCommandSystem,
  useRegionalCommand,
  useScope,
} from '../shortcuts'
import type { AppCommand } from '../catalog'
import { savePreferences } from '../preferences'
import {
  ShowHintTooltip,
  showHintTooltip,
} from '../../components/hints/ShowHintTooltip'
import {
  ShortcutsHelp,
  ShortcutPanel,
} from '../../components/shortcuts-help/Panels'
import { preferences } from '../../data/preferences'

afterEach(() => {
  cleanup()
  history.replaceState({}, '', '/0/inbox')
  vi.restoreAllMocks()
})
function setup(child?: React.ReactNode, flags?: HelpFlags) {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  function Shell({ children }: PropsWithChildren) {
    useEffect(() => runtime.start(false), [])
    return (
      <DataContext.Provider value={runtime}>
        <AccountContext.Provider value="demo">
          <CommandSystemProvider flags={flags}>
            {children}
          </CommandSystemProvider>
        </AccountContext.Provider>
      </DataContext.Provider>
    )
  }
  const view = render(<Shell>{child}</Shell>)
  return {
    ...view,
    runtime,
    box,
    ready: () =>
      waitFor(() => expect(box.list('inbox').ids.length).toBeGreaterThan(0)),
  }
}
const key = (
  key: string,
  options: KeyboardEventInit = {},
  target: EventTarget = window,
) => fireEvent.keyDown(target as Element, { key, ...options })
describe('mailbox keyboard entry points', () => {
  it('resolves Mod+S by selection and draft sharing state', async () => {
    const { box, runtime, ready } = setup(undefined, { team: true })
    await ready()
    const ids = box.list('inbox').ids
    const seen: string[] = []
    const off = onAppIntent(({ id }) => seen.push(id))
    try {
      act(() => box.patch('inbox', { selected: new Set(ids.slice(0, 2)) }))
      key('s', { ctrlKey: true })
      expect(seen).toEqual([])
      act(() => box.patch('inbox', { selected: new Set() }))
      key('s', { ctrlKey: true })
      expect(seen).toEqual(['SHARE_CONVERSATION'])
      await act(async () => {
        await box.detail(ids[0]!)
      })
      const thread = box.state.threads[ids[0]!]!
      const account = runtime.accounts.getState().items[0]!
      const draft = createDraft('reply', 'reply', account, thread.messages![0])
      act(() => {
        box.store.setState({ drafts: { [draft.id]: draft } })
        navigate({ kind: 'compose', draftId: draft.id })
      })
      key('s', { ctrlKey: true })
      expect(seen.at(-1)).toBe('TOGGLE_SHARE_DRAFT')
      act(() =>
        box.ingest([
          { ...thread, meta: { ...thread.meta, sharedDraft: true, draftShares: [{
            draftId: draft.id, status: 'team-shared', participants: [], name: 'Alex', link: 'local', sharedAt: 1,
          }] } },
        ]),
      )
      key('K', { ctrlKey: true, shiftKey: true })
      const input = screen.getByRole('combobox')
      fireEvent.change(input, { target: { value: 'Unshare Draft' } })
      const option = screen.getByRole('option', { name: 'Unshare Draft' })
      expect(option.querySelector('.Key')).toBeNull()
    } finally {
      off()
    }
  })
  it('toggles U on the focused row, then marks a mixed selection read and toggles it back to unread', async () => {
    const { box, ready } = setup()
    await ready()
    const ids = box.list('inbox').ids
    const unread = (id: string) => box.state.threads[id]!.unreadCount > 0
    const focused = ids[box.list('inbox').focus]!
    const others = ids.filter((id) => id !== focused)
    const otherStates = others.map(unread)
    const original = unread(focused)
    for (const next of [!original, original]) {
      key('u')
      expect(unread(focused)).toBe(next)
      expect(others.map(unread)).toEqual(otherStates)
    }
    const selected = [others.find(unread)!, others.find((id) => !unread(id))!]
    const unselected = ids.filter((id) => !selected.includes(id))
    const unselectedStates = unselected.map(unread)
    act(() => box.patch('inbox', { selected: new Set(selected) }))
    for (const next of [false, true]) {
      key('u')
      expect(selected.map(unread)).toEqual([next, next])
      expect(unselected.map(unread)).toEqual(unselectedStates)
    }
    act(() => navigate({ kind: 'thread', accountIndex: 0, threadId: focused }))
    key('u')
    expect(unread(focused)).toBe(!original)
    expect(selected.map(unread)).toEqual([true, true])
  })
  it('adds and removes each filter on the current query, including from an open search result', async () => {
    const { box, ready } = setup()
    await ready()
    const query = 'subject:is:unread "keep is:unread here"'
    act(() => navigate({ kind: 'search', accountIndex: 0, q: query }))
    const search = (q: string) =>
      expect(parseRoute(location.href)).toEqual({
        kind: 'search',
        accountIndex: 0,
        q,
      })
    for (const [letter, token] of [
      ['U', 'is:unread'],
      ['I', 'is:important'],
      ['S', 'is:starred'],
    ] as const) {
      key(letter, { shiftKey: true })
      search(query + ' ' + token)
      act(() =>
        navigate({
          kind: 'thread',
          accountIndex: 0,
          threadId: box.list('inbox').ids[0]!,
        }),
      )
      key(letter, { shiftKey: true })
      search(query)
    }
  })
  it.each(['outlook', 'imap'] as const)(
    'only binds the unread filter on %s',
    async (provider) => {
      const { runtime, ready } = setup()
      await ready()
      await waitFor(() =>
        expect(runtime.accounts.getState().items).toHaveLength(1),
      )
      act(() =>
        runtime.accounts.setState(({ items }) => ({
          items: items.map((account) => ({ ...account, provider })),
        })),
      )
      for (const letter of ['I', 'S']) {
        expect(key(letter, { shiftKey: true })).toBe(true)
        expect(parseRoute(location.href).kind).toBe('list')
      }
      key('U', { shiftKey: true })
      expect(parseRoute(location.href)).toEqual({
        kind: 'search',
        accountIndex: 0,
        q: 'is:unread',
      })
    },
  )
  it('moves, selects, stars and archives the target and undoes the modifier', async () => {
    const { box, ready } = setup()
    await ready()
    key('j')
    expect(box.list('inbox').focus).toBe(1)
    const id = box.list('inbox').ids[1]!
    key('x')
    expect(box.list('inbox').selected.has(id)).toBe(true)
    const starred = box.state.threads[id]!.isStarred
    key('s')
    expect(box.state.threads[id]!.isStarred).toBe(!starred)
    key('e')
    expect(box.state.threads[id]!.isInInbox).toBe(false)
    key('z')
    await waitFor(() => expect(box.state.threads[id]!.isInInbox).toBe(true))
  })
  it('opens snooze from Command, returns to Command on Esc, then dispatches a preset selected by Tab and Enter', async () => {
    const { runtime, box, ready } = setup()
    await ready()
    const dispatch = vi.spyOn(runtime.modifiers, 'dispatchModifier')
    const id = box.list('inbox').ids[0]!
    key('k', { ctrlKey: true })
    let input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'snooze' } })
    key('Enter', {}, input)
    input = screen.getByRole('combobox', { name: 'Remind me' })
    key('Escape', {}, input)
    expect(
      screen.getByRole('dialog', { name: 'Superhuman Command' }),
    ).toBeDefined()
    key('Escape', {}, screen.getByRole('combobox'))
    key('h')
    input = screen.getByRole('combobox', { name: 'Remind me' })
    key('Tab', {}, input)
    const drop = screen.getByRole('listbox', { name: 'Options' })
    key('ArrowDown', {}, drop)
    key('Enter', {}, drop)
    expect(screen.getByRole('button', { name: 'regardless' })).toBeDefined()
    key('Enter', {}, input)
    await waitFor(() =>
      expect(box.state.threads[id]?.meta.snoozedUntil).toBeGreaterThan(
        Date.now(),
      ),
    )
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'snooze',
        accountId: 'demo',
        threadIds: [id],
        onlyIfNoReply: false,
      }),
      expect.any(Function),
    )
  })
  it('creates then applies a label to the focused thread, preserving the original target', async () => {
    const { box, ready } = setup()
    await ready()
    const id = box.list('inbox').ids[0]!
    key('l')
    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Projects/November' } })
    key('Enter', {}, input)
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    await waitFor(() =>
      expect(box.state.threads[id]?.labelIds).toContain('Projects/November'),
    )
  })
  it('retries a failed create job from Move with the original selection and destination', async () => {
    const { box, runtime, ready } = setup()
    await ready()
    const [first, second, other] = box.list('inbox').ids
    const name = 'Project review'
    const post = vi.spyOn(box.api, 'post').mockResolvedValueOnce({ id: 'job' })
    act(() => box.patch('inbox', { selected: new Set([first!, second!]) }))
    key('v')
    const input = screen.getByRole('combobox')
    fireEvent.change(input, { target: { value: name } })
    key('Enter', {}, input)
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    await waitFor(() => expect(box.state.queue.job).toBeDefined())
    expect(box.state.labels.some((l) => l.name === name)).toBe(true)
    act(() => {
      box.patch('inbox', { selected: new Set(), focus: 2 })
      runtime.modifiers.status({
        type: 'modifier.status',
        id: 'job',
        status: 'failed',
        error: 'internal failure',
      })
    })
    expect(box.state.labels.some((l) => l.name === name)).toBe(false)
    expect(box.state.error).toBeUndefined()
    const [failure] = box.state.retryableErrors
    expect(failure?.message).toBe('Sorry! Failed to create label.')
    expect(failure?.actionLabel).toBe('Try Again')
    await act(async () => {
      await failure!.retry()
    })
    await waitFor(() => {
      for (const id of [first!, second!]) {
        expect(box.state.threads[id]?.labelIds).toContain(name)
        expect(box.state.threads[id]?.isInInbox).toBe(false)
      }
    })
    expect(box.state.threads[other!]?.labelIds).not.toContain(name)
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0])
  })
  it.each([
    ['inbox', true],
    ['all', false],
  ] as const)('dismisses a snoozed reader only when its row departs %s', async (listId, dismissReader) => {
    const { box, ready } = setup()
    await ready()
    const threadId = box.list('inbox').ids[0]!
    await act(async () => {
      await box.load(listId)
      navigate({ kind: 'list', accountIndex: 0, listId })
      navigate({ kind: 'thread', accountIndex: 0, threadId })
    })
    const handle = vi.fn()
    const off = onAppIntent(handle)
    try {
      key('h')
      key('Enter', {}, screen.getByRole('combobox'))
      expect(handle).toHaveBeenCalledWith(expect.objectContaining({
        id: 'SNOOZE', threadIds: [threadId],
        undoNotice: expect.objectContaining({ dismissReader }),
      }))
    } finally {
      off()
    }
  })
  it('keeps the original picker target when the list cursor changes before invocation', async () => {
    const { box, ready } = setup()
    await ready()
    const [first, second] = box.list('inbox').ids
    key('h')
    act(() => box.patch('inbox', { focus: 1 }))
    key('Enter', {}, screen.getByRole('combobox'))
    expect(box.state.threads[first!]!.meta.snoozedUntil).toBeGreaterThan(
      Date.now(),
    )
    expect(box.state.threads[second!]!.meta.snoozedUntil).toBeFalsy()
  })
  it('restores an outside-closed query selected for replacement and focuses the launcher on close', async () => {
    function Launch() {
      const { invoke } = useCommandSystem()
      return <button onClick={() => invoke('COMMAND_PALETTE')}>Launch</button>
    }
    const { ready } = setup(<Launch />)
    await ready()
    const launcher = screen.getByRole('button', { name: 'Launch' })
    launcher.focus()
    fireEvent.click(launcher)
    const input = screen.getByRole('combobox') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'settings' } })
    const outside = document.querySelector('.Command')!
    fireEvent.mouseDown(outside)
    fireEvent.mouseUp(outside)
    expect(document.activeElement).toBe(launcher)
    key('k', { ctrlKey: true }, launcher)
    const restored = screen.getByRole('combobox') as HTMLInputElement
    expect(restored.value).toBe('settings')
    expect([restored.selectionStart, restored.selectionEnd]).toEqual([0, 8])
  })
  it('returns a contact picker result to the owning UI as a mailbox-scoped intent', async () => {
    const { ready } = setup()
    await ready()
    const handle = vi.fn(),
      off = onAppIntent(handle)
    try {
      key('k', { ctrlKey: true })
      const input = screen.getByRole('combobox')
      fireEvent.change(input, { target: { value: 'Meet With' } })
      key('Enter', {}, input)
      await screen.findByRole('option', { name: /Mina Patel/ })
      fireEvent.click(screen.getByRole('option', { name: /Mina Patel/ }))
      expect(handle).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'CALENDAR_MEET_WITH',
          accountId: 'demo',
          argument: { value: 'mina.patel@example.org' },
        }),
      )
    } finally {
      off()
    }
  })
  it('lets typed punctuation through inside prose and opens Command on a collapsed editor selection', async () => {
    function Editor() {
      useScope('compose')
      return <textarea defaultValue="hello" aria-label="Body" />
    }
    const { ready } = setup(<Editor />)
    await ready()
    const field = screen.getByRole('textbox') as HTMLTextAreaElement
    field.focus()
    field.setSelectionRange(5, 5)
    expect(key(';', {}, field)).toBe(true)
    key('k', { ctrlKey: true }, field)
    expect(screen.getByRole('combobox')).toBeDefined()
  })
  it('restores the underlying frame and original keys when a child registration unmounts', async () => {
    const custom = vi.fn()
    function Pane() {
      useScope('thread')
      const command = useMemo<AppCommand>(
        () => ({
          id: 'MARK_DONE',
          title: 'Regional done',
          section: 'Actions',
          keys: ['q'],
          scopes: ['thread'],
          run: custom,
        }),
        [],
      )
      useRegionalCommand(command)
      return null
    }
    function Stack() {
      useScope('list')
      const [show, setShow] = useState(false)
      return (
        <>
          <button onClick={() => setShow(!show)}>Toggle pane</button>
          <output>{useCommandSystem().region}</output>
          {show && <Pane />}
        </>
      )
    }
    const { box, ready } = setup(<Stack />)
    await ready()
    const id = box.list('inbox').ids[0]!
    fireEvent.click(screen.getByRole('button', { name: 'Toggle pane' }))
    expect(screen.getByText('thread')).toBeDefined()
    key('e')
    expect(custom).not.toHaveBeenCalled()
    key('q')
    expect(custom).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Toggle pane' }))
    expect(screen.getByText('list')).toBeDefined()
    key('e')
    expect(box.state.threads[id]?.isInInbox).toBe(false)
  })
  it('suppresses list shortcuts in an input and releases a regional registration on unmount', async () => {
    const run = vi.fn()
    function Child() {
      useScope('compose')
      const c = useMemo<AppCommand>(
        () => ({
          id: 'TEST_SEND',
          scopes: ['compose'],
          title: 'Test Send',
          section: 'Compose',
          keys: ['mod+enter'],
          run,
        }),
        [],
      )
      useRegionalCommand(c)
      return null
    }
    function Region() {
      return <output>{useCommandSystem().region}</output>
    }
    const { box, ready, unmount } = setup(
      <>
        <Child />
        <Region />
      </>,
    )
    await ready()
    expect(screen.getByText('compose')).toBeDefined()
    key('Enter', { ctrlKey: true })
    expect(run).toHaveBeenCalledOnce()
    unmount()
    key('Enter', { ctrlKey: true })
    expect(run).toHaveBeenCalledOnce()
    const next = setup(<input aria-label="Type" />)
    await next.ready()
    const focus = next.box.list('inbox').focus
    key('j', {}, screen.getByRole('textbox'))
    expect(next.box.list('inbox').focus).toBe(focus)
    key('j')
    expect(next.box.list('inbox').focus).toBe(focus + 1)
    expect(box.list('inbox').focus).toBe(0)
  })
})
describe('right panes and teaching hints', () => {
  it('renders the ordered groups, filters sections and highlights matches', () => {
    render(
      <ShortcutsHelp
        flags={{ developer: true, ai: true, team: true }}
        close={() => {}}
      />,
    )
    expect(
      [...document.querySelectorAll('.ShortcutsHelp-subtable-title')].map(
        (x) => x.textContent,
      ),
    ).toEqual([
      'Developer',
      'Actions',
      'Navigation',
      'Conversations',
      'Labels',
      'Messages',
      'Compose',
      'Pop Out Compose',
      'Format',
      'Folders',
      'Windows',
      'Calendar',
      'Filters',
    ])
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'hyperlink' },
    })
    expect(
      document.querySelectorAll('.ShortcutsHelp-subtable-title'),
    ).toHaveLength(1)
    expect(
      document.querySelector('.ShortcutsHelp-shortcut-row-highlighted')
        ?.textContent,
    ).toContain('Hyperlink')
  })
  it('removes exact-selection operations in select-all mode', () => {
    render(<ShortcutPanel selectAll />)
    expect(screen.queryByText('Remind Me (Snooze)')).toBeNull()
    expect(screen.getByText('Mark Done (Archive)')).toBeDefined()
  })
  it('teaches mouse actions once and persists dismissal in preferences', () => {
    savePreferences({ dismissed: [], hintsEnabled: true })
    render(<ShowHintTooltip />)
    act(() => showHintTooltip('MOVE', 'keyboard'))
    expect(screen.queryByRole('status')).toBeNull()
    act(() => showHintTooltip('MOVE', 'mouse'))
    fireEvent.click(within(screen.getByRole('status')).getByRole('button'))
    act(() => showHintTooltip('MOVE'))
    expect(screen.queryByRole('status')).toBeNull()
    expect(JSON.stringify(preferences.getState())).toContain('"MOVE"')
  })
})
