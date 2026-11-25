// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { Dialog } from '@ultrahuman/ui'
import { CalendarController } from '../components/calendar/controller'
import { routeCalendar } from './adapters/calendar'
import { settings } from '../components/settings/store'
import { appearance, setAppearance } from '../components/settings/theme'
import { App } from '../App'
import { Runtime } from '../data/runtime'
import { Client, ApiError } from '../data/api/client'
import { fakeServer } from '../data/dev/fakeServer'
import { preferences } from '../data/preferences'
import { initialAccount, applyPlatform } from './platform'
import { listActions, readerActions, editorActions } from './adapters/commands'
import type { NativeApi } from '../../../desktop/src/native-api'
import type { Thread } from '@ultrahuman/core'
import invitation from '../components/calendar/tests/fixtures/google.ics?raw'
import indexHtml from '../../index.html?raw'

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  )
  HTMLElement.prototype.scrollIntoView = () => {}
  HTMLElement.prototype.scrollTo = () => {}
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get: () => 400,
  })
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get: () => 900,
  })
})
beforeEach(() => {
  history.replaceState({}, '', '/0/inbox')
  settings.update('demo', { theme: undefined })
  settings.reconnect('demo')
  preferences.setState((state) => ({
    ...state,
    theme: 'snow',
    appearance: undefined,
    accountThemesMigrated: undefined,
    lastLists: {},
    paneWidths: {},
  }))
})
afterEach(() => {
  cleanup()
  delete window.NativeApi
  document.querySelector('.LayerTarget')?.remove()
  vi.restoreAllMocks()
})
it('applies the platform, critical rem ladder and reactive Origin theme', async () => {
  applyPlatform()
  expect(document.documentElement.classList.contains('isBrowser')).toBe(true)
  for (const [width, regular, pop] of [
    [1680, 17, 13],
    [1440, 15, 11],
    [1280, 13.5, 10],
    [1152, 12, 0],
    [1024, 10, 0],
  ]) {
    const css = indexHtml.replace(/\s/g, '')
    expect(css).toContain(
      `@media(max-width:${width}px){html{font-size:${regular}px}` +
        (pop ? `html.hasPoppedOutDraft{font-size:${pop}px}` : ''),
    )
  }
  render(<App runtime={fakeServer()} live={false} />)
  await screen.findByRole('button', { name: 'Settings' })
  act(() => settings.update('demo', { theme: 'dark' }))
  expect(document.body.dataset.originMode).toBe('dark')
  expect(document.body.classList.contains('Theme-carbon')).toBe(true)
  expect(document.body.classList.contains('Theme-dark')).toBe(true)
})
it('preserves Classic Carbon in settings when the account list refreshes after migration', async () => {
  setAppearance('carbon')
  const runtime = fakeServer()
  render(<App runtime={runtime} live={false} />)
  await screen.findByRole('button', { name: 'Settings' })
  expect(settings.account('demo').theme).toBe('carbon')
  await act(() => runtime.loadAccounts())
  expect(appearance(preferences.getState())).toBe('carbon')
})
it('shows login only after a successful empty account response', async () => {
  const runtime = new Runtime(
    new Client('http://local.test', async () => Response.json([])),
  )
  render(<App runtime={runtime} live={false} />)
  expect(screen.getByText('Loading accounts…')).toBeTruthy()
  expect(await screen.findByText('Sign in with Google')).toBeTruthy()
})
it('restores the same list DOM after opening and escaping a conversation', async () => {
  render(<App runtime={fakeServer()} live={false} />)
  await waitFor(() =>
    expect(
      document.querySelector('.ThreadListItem:not(.ThreadList-measure)'),
    ).toBeTruthy(),
  )
  const list = document.querySelector('.ThreadList')
  fireEvent.keyDown(window, { key: 'j' })
  const cursorId = list?.getAttribute('aria-activedescendant')
  expect(cursorId).toBeTruthy()
  fireEvent.keyDown(window, { key: 'Enter' })
  await waitFor(() =>
    expect(document.querySelector('.MessagePane')).toBeTruthy(),
  )
  expect(list?.closest('[hidden]')).toBeTruthy()
  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(location.pathname).toBe('/0/inbox'))
  expect(document.querySelector('.ThreadList')).toBe(list)
  expect(list?.closest('[hidden]')).toBeNull()
  expect(document.activeElement).toBe(list)
  expect(list?.getAttribute('aria-activedescendant')).toBe(cursorId)
})
it('loads the focused sender profile when the collapsed sidebar is opened', async () => {
  const runtime = fakeServer()
  const get = vi.spyOn(runtime.api, 'get')
  const search = vi.spyOn(runtime.api, 'searchPage')
  const previous = preferences.getState()
  preferences.setState({ contactsCollapsed: true })
  try {
    history.replaceState({}, '', '/0/thread/t1')
    render(<App runtime={runtime} live={false} />)
    await waitFor(() => expect(document.querySelector('.MessagePane-expanded')).toBeTruthy())
    const email = 'jon.bell@example.org'
    const readProfile = () => get.mock.calls.some(([path]) =>
      path.endsWith('/contacts?q=' + encodeURIComponent(email)),
    )
    const readRecent = () => get.mock.calls.some(([path]) =>
      path.endsWith('/contacts/' + encodeURIComponent(email) + '/threads?limit=5'),
    )
    expect(document.querySelector('.ContactPane')).toBeNull()
    expect(readRecent()).toBe(false)
    expect(readProfile()).toBe(false)
    expect(search).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Show contact pane' }))
    await waitFor(() => expect(document.querySelector('.ContactEmail bdi')?.textContent).toBe(email))
    expect(readProfile()).toBe(true)
    expect(readRecent()).toBe(true)
    expect(search).not.toHaveBeenCalled()
  } finally {
    cleanup()
    preferences.setState(previous, true)
  }
})
it('keeps native activation on the contact toggle and forwards modified shortcuts', async () => {
  history.replaceState({}, '', '/0/thread/t1')
  render(<App runtime={fakeServer()} live={false} />)
  const button = await screen.findByRole('button', { name: 'Hide contact pane' })
  const onDocumentKey = vi.fn((event: KeyboardEvent) => event.preventDefault())
  document.addEventListener('keydown', onDocumentKey)
  try {
    expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true)
    expect(fireEvent.keyDown(button, { key: ' ' })).toBe(true)
    expect(onDocumentKey).not.toHaveBeenCalled()
    fireEvent.keyDown(button, { key: 'Enter', shiftKey: true })
    expect(onDocumentKey).toHaveBeenCalledOnce()
  } finally {
    document.removeEventListener('keydown', onDocumentKey)
  }
})
it('routes list, message, and editor commands to their scoped controllers', () => {
  expect(listActions).toMatchObject({
    MOVE_DOWN: 'focusNext',
    THREAD_OPEN: 'open',
    MARK_DONE: 'archiveFocusedOrSelected',
  })
  expect(readerActions).toMatchObject({
    MARK_DONE: 'archive',
    MESSAGE_NEXT: 'nextMessage',
    BACK: 'back',
  })
  expect(editorActions).toMatchObject({ POP_OUT_DRAFT: 'pop', SEND: 'send' })
})
it('reuses the kit modal stack, traps tab and restores focus on nested Escape', () => {
  function Layers() {
    const [depth, setDepth] = useState(0)
    return (
      <>
        <button onClick={() => setDepth(1)}>Open</button>
        {depth > 0 && (
          <Dialog title="First" onClose={() => setDepth(0)}>
            <button onClick={() => setDepth(2)}>Next</button>
          </Dialog>
        )}
        {depth > 1 && (
          <Dialog title="Second" onClose={() => setDepth(1)}>
            <button>Last</button>
          </Dialog>
        )}
      </>
    )
  }
  render(<Layers />)
  const opener = screen.getByText('Open')
  opener.focus()
  fireEvent.click(opener)
  const next = screen.getByText('Next')
  next.focus()
  fireEvent.click(next)
  expect(
    document.querySelectorAll('.LayerTarget-modal [role=dialog]'),
  ).toHaveLength(2)
  screen.getByText('Last').focus()
  fireEvent.keyDown(document, { key: 'Tab' })
  expect(document.activeElement).not.toBe(screen.getByText('Last'))
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(document.activeElement).toBe(next)
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(document.activeElement).toBe(opener)
})
it('binds a native tab, forwards its title and routes notification clicks and resume', async () => {
  let link: Parameters<NativeApi['onDeepLink']>[0] | undefined
  let click: Parameters<NativeApi['onNotificationClick']>[0] | undefined
  let power: Parameters<NativeApi['onPowerEvent']>[0] | undefined
  const ok = () => vi.fn().mockResolvedValue(undefined)
  const native = {
    isNative: true,
    platform: 'darwin',
    getAccount: vi.fn().mockResolvedValue({ id: 'demo' }),
    setAccount: ok(),
    setPendingAuthProvider: ok(),
    setBadge: ok(),
    setTabTitle: ok(),
    setTheme: ok(),
    setBackdropState: ok(),
    onPowerEvent: (fn: typeof power) => {
      power = fn
      return () => {}
    },
    onNotificationClick: (fn: typeof click) => {
      click = fn
      return () => {}
    },
    onDeepLink: (fn: typeof link) => {
      link = fn
      return () => {}
    },
    onKeyboardShortcuts: () => () => {},
  }
  window.NativeApi = native as unknown as NativeApi
  applyPlatform()
  expect(
    document.documentElement.classList.contains(
      'isElectronNativeWithoutBackdrop',
    ),
  ).toBe(true)
  const runtime = fakeServer(),
    refresh = vi.spyOn(runtime, 'refresh')
  render(
    <App
      runtime={runtime}
      live={false}
      initialAccountId={await initialAccount()}
    />,
  )
  await waitFor(() =>
    expect(native.setAccount).toHaveBeenCalledWith({
      id: 'demo',
      email: 'alex@example.com',
      color: '#714cb6',
    }),
  )
  expect(native.setTabTitle).toHaveBeenCalled()
  act(() => power?.('resume'))
  expect(refresh).toHaveBeenCalled()
  act(() => click?.({ id: 'notice', threadId: 't1', accountId: 'demo' }))
  expect(location.pathname).toBe('/0/thread/t1')
  act(() => link?.({ type: 'add-account', accountId: 'demo' }))
  expect(
    await screen.findByRole('dialog', { name: 'Add an email account' }),
  ).toBeTruthy()
  expect(history.state.settingsBackground).toBe('/0/thread/t1')
})
it('confirms a discard when the service identifies an absent draft', async () => {
  const runtime = fakeServer()
  vi.spyOn(runtime.api, 'post').mockRejectedValue(
    new ApiError(404, '{"error":"Draft not found"}'),
  )
  const result = runtime.modifiers.dispatchModifier({
    type: 'discardDraft',
    accountId: 'demo',
    draftId: 'pristine',
  })
  expect(await result.submitted).toBeTruthy()
  expect(result.canUndo).toBe(false)
  expect(runtime.mailbox('demo').state.error).toBeFalsy()
})

it('opens a dedicated compose window without the rail and applies the popout scale', async () => {
  history.replaceState({}, '', '/0/inbox?compose=1&accountId=demo')
  render(<App runtime={fakeServer()} live={false} initialAccountId="demo" />)
  await waitFor(() =>
    expect(document.querySelector('.shell-popout .ComposeForm')).toBeTruthy(),
  )
  expect(document.documentElement.classList.contains('hasPoppedOutDraft')).toBe(
    true,
  )
  expect(document.querySelector('.LeftRail')).toBeNull()
})
it('advances the list cursor after archive in the reader and preserves Undo', async () => {
  const runtime = fakeServer()
  render(<App runtime={runtime} live={false} />)
  const box = runtime.mailbox('demo')
  await waitFor(() => expect(box.list('inbox').ids.length).toBeGreaterThan(1))
  const [first, second] = box.list('inbox').ids
  fireEvent.keyDown(window, { key: 'Enter' })
  await waitFor(() =>
    expect(document.querySelector('.MessagePane')).toBeTruthy(),
  )
  fireEvent.keyDown(window, { key: 'e' })
  await waitFor(() => expect(location.pathname).toBe('/0/thread/' + second))
  expect(box.state.threads[first!]!.isInInbox).toBe(false)
  fireEvent.keyDown(window, { key: 'z' })
  await waitFor(() => expect(box.state.threads[first!]!.isInInbox).toBe(true))
})
it('keeps the list mounted under settings and returns to login on confirmed local sign-out', async () => {
  const runtime = fakeServer()
  render(<App runtime={runtime} live={false} />)
  const gear = await screen.findByRole('button', {
    name: 'Settings',
  })
  const list = document.querySelector('.ThreadList')
  fireEvent.click(gear)
  fireEvent.click(screen.getByRole('button', { name: 'Theme' }))
  const dialog = screen.getByRole('dialog', { name: 'Theme' })
  fireEvent.keyDown(dialog, { key: 'Escape' })
  expect(location.pathname).toBe('/settings')
  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(location.pathname).toBe('/0/inbox'))
  expect(document.querySelector('.ThreadList')).toBe(list)
  fireEvent.click(gear)
  fireEvent.click(screen.getByRole('button', { name: 'Sign Out' }))
  fireEvent.click(
    screen
      .getByRole('dialog', { name: 'Sign Out' })
      .querySelector('.isPrimary')!,
  )
  expect(await screen.findByText('Sign in with Google')).toBeTruthy()
  expect(runtime.accounts.getState().items[0]?.id).toBe('demo')
  expect(location.pathname).toBe('/')
})

it('routes calendar commands through one controller, including the time picker and instant creation', () => {
  const controller = new CalendarController(
    'UTC',
    () => new Date('2026-11-23T12:00:00Z'),
  )
  const close = vi.fn(),
    share = vi.fn()
  const run = (id: string, at?: number) =>
    routeCalendar(id, { at }, controller, false, close, share)
  run('CALENDAR_DAY')
  run('JUMP_TO_DATE', Date.parse('2026-12-01T03:00Z'))
  expect(controller.snapshot()).toMatchObject({
    view: 'day',
    date: '2026-12-01',
  })
  run('CALENDAR_TODAY')
  expect(controller.snapshot().date).toBe('2026-11-23')
  run('INSTANT_EVENT')
  expect(controller.snapshot()).toMatchObject({
    view: 'week',
    create: 'instant',
  })
  run('SHARE_AVAILABILITY')
  expect(share).toHaveBeenCalledOnce()
  routeCalendar('CLOSE_WEEK', undefined, controller, true, close, share)
  expect(close).toHaveBeenCalledOnce()
})
it('opens the chooser in a new native account tab and binds after selection', async () => {
  const ok = () => vi.fn().mockResolvedValue(undefined)
  const native = {
    isNative: true,
    setAccount: ok(),
    setPendingAuthProvider: ok(),
    setBadge: ok(),
    setTabTitle: ok(),
    setBackdropState: ok(),
    setTheme: ok(),
    onDeepLink: () => () => {},
    onNotificationClick: () => () => {},
    onPowerEvent: () => () => {},
    onKeyboardShortcuts: () => () => {},
  }
  window.NativeApi = native as unknown as NativeApi
  history.replaceState({}, '', '/?addAccount=1')
  render(<App runtime={fakeServer()} live={false} initialAccountId={null} />)
  await screen.findByRole('dialog', { name: 'Add an email account' })
  expect(native.setAccount).not.toHaveBeenCalled()
  fireEvent.click(screen.getByText('alex@example.com'))
  await waitFor(() =>
    expect(native.setAccount).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'demo' }),
    ),
  )
  expect(location.pathname).toBe('/0/inbox')
})

it('mounts the provider-backed RSVP card on the invitation message', async () => {
  vi.stubEnv('VITE_ULTRAHUMAN_FAKE', '1')
  try {
    const runtime = fakeServer()
    const request = runtime.api.get.bind(runtime.api)
    vi.spyOn(runtime.api, 'get').mockImplementation(
      async <T,>(path: string, signal?: AbortSignal) => {
        const result = await request<T>(path, signal)
        if (path === '/api/demo/threads/t3') {
          const message = (result as Thread).messages![0]!
          message.attachments = [
            {
              id: 'invite',
              messageId: message.id,
              mimeType: 'text/calendar',
              filename: 'invite.ics',
              size: invitation.length,
              isInline: false,
            },
          ]
        }
        return result
      },
    )
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(invitation),
    )
    history.replaceState({}, '', '/0/thread/t3')
    render(<App runtime={runtime} live={false} />)
    const card = await screen.findByRole('article', {
      name: 'Product design review',
    })
    expect(card.closest('.MessagePane')?.getAttribute('data-message-id')).toBe(
      'm3',
    )
    const yes = card.querySelector<HTMLButtonElement>(
      'button[data-responsestatus=accepted]',
    )!
    fireEvent.click(yes)
    await waitFor(() => expect(yes.getAttribute('aria-pressed')).toBe('true'))
  } finally {
    vi.unstubAllEnvs()
  }
})
