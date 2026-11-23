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
import { App } from '../App'
import { Runtime } from '../data/runtime'
import { Client, ApiError } from '../data/api/client'
import { fakeServer } from '../data/dev/fakeServer'
import { preferences } from '../data/preferences'
import { initialAccount, applyPlatform } from './platform'
import { listActions, readerActions, editorActions } from './adapters/commands'
import type { NativeApi } from '../../../desktop/src/native-api'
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
  preferences.setState({ theme: 'snow', lastLists: {}, paneWidths: {} })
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
  act(() => preferences.setState({ theme: 'carbon' }))
  expect(document.body.dataset.originMode).toBe('dark')
  expect(document.body.classList.contains('Theme-carbon')).toBe(true)
  expect(document.body.classList.contains('Theme-dark')).toBe(true)
})
it('shows login only after a successful empty account response', async () => {
  const runtime = new Runtime(
    new Client('http://local.test', async () => Response.json([])),
  )
  render(<App runtime={runtime} live={false} />)
  expect(screen.getByText('Connecting…')).toBeTruthy()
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
  fireEvent.keyDown(window, { key: 'Enter' })
  await waitFor(() =>
    expect(document.querySelector('.MessagePane')).toBeTruthy(),
  )
  expect(list?.closest('[hidden]')).toBeTruthy()
  fireEvent.keyDown(window, { key: 'Escape' })
  await waitFor(() => expect(location.pathname).toBe('/0/inbox'))
  expect(document.querySelector('.ThreadList')).toBe(list)
  expect(list?.closest('[hidden]')).toBeNull()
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
  let click: Parameters<NativeApi['onNotificationClick']>[0] | undefined
  let power: Parameters<NativeApi['onPowerEvent']>[0] | undefined
  const ok = () => vi.fn().mockResolvedValue(undefined)
  const native = {
    isNative: true,
    platform: 'darwin',
    getAccount: vi.fn().mockResolvedValue({ id: 'demo' }),
    setAccount: ok(),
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
    onDeepLink: () => () => {},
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
    }),
  )
  expect(native.setTabTitle).toHaveBeenCalled()
  act(() => power?.('resume'))
  expect(refresh).toHaveBeenCalled()
  act(() => click?.({ id: 'notice', threadId: 't1', accountId: 'demo' }))
  expect(location.pathname).toBe('/0/thread/t1')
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
