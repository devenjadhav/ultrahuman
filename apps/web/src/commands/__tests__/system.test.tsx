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
function setup(child?: React.ReactNode) {
  const runtime = fakeServer(),
    box = runtime.mailbox('demo')
  function Shell({ children }: PropsWithChildren) {
    useEffect(() => runtime.start(false), [])
    return (
      <DataContext.Provider value={runtime}>
        <AccountContext.Provider value="demo">
          <CommandSystemProvider>{children}</CommandSystemProvider>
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
    const drop = screen.getByRole('button', { name: /if no reply ⌄/ })
    key('ArrowDown', {}, drop)
    key('Enter', {}, drop)
    expect(screen.getByRole('button', { name: /regardless ⌄/ })).toBeDefined()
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
      }),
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
