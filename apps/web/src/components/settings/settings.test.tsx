// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import type { Account, Snippet, SplitInbox } from '@ultrahuman/core'
import { Runtime } from '../../data/runtime'
import { Client } from '../../data/api/client'
import { DataContext } from '../../data/hooks'
import { openSettings, closeSettings, settingsIntents } from './controller'
import { SettingsSurface } from './Surface'
import { ThemeBinding, ThemePicker } from './ThemePicker'
import { choices, matrix, type Theme } from './theme'
import { SettingsStore, settings } from './store'
import { Signature } from './Accounts'
import { Snippets, Splits, validateSplit } from './Catalog'
import { AuthButtons } from '../onboarding/Login'
import { FirstRunGate } from '../onboarding/Onboarding'
const account: Account = {
  id: 'a',
  provider: 'gmail',
  email: 'alex@example.com',
  displayName: 'Alex',
  aliases: [{ email: 'work@example.com' }],
  position: 0,
  createdAt: 1,
}
function runtime(
  handler: (path: string, method: string, body?: unknown) => unknown = () => [],
) {
  const fetcher = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const result = handler(
        new URL(String(input)).pathname,
        init?.method ?? 'GET',
        init?.body ? JSON.parse(String(init.body)) : undefined,
      )
      return result instanceof Response ? result : Response.json(result)
    },
  )
  const rt = new Runtime(new Client('http://localhost:7777', fetcher))
  rt.accounts.setState({ items: [account] })
  return rt
}
const provider = (rt: Runtime, child: React.ReactNode) =>
  render(<DataContext.Provider value={rt}>{child}</DataContext.Provider>)
beforeEach(() => {
  localStorage.clear()
  settings.update('a', { theme: 'light' })
  history.replaceState({}, '', '/1/list/sent')
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  delete window.NativeApi
})
describe('settings routes and focus', () => {
  it('opens a dialog over the menu, traps Tab and restores the originating URL', async () => {
    const rt = runtime()
    provider(rt, <SettingsSurface account={account} />)
    act(() =>
      settingsIntents.dispatch({ type: 'openSettings', section: 'theme' }),
    )
    expect(location.pathname).toBe('/settings/theme')
    const dialog = screen.getByRole('dialog'),
      first = screen.getByRole('button', { name: 'Close' }),
      last = screen.getByLabelText('Superhuman')
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
    fireEvent.keyDown(last, { key: 'Tab' })
    expect(document.activeElement).toBe(first)
    fireEvent.keyDown(first, { key: 'Escape' })
    expect(location.pathname).toBe('/settings')
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.keyDown(screen.getByRole('navigation'), { key: 'Escape' })
    await waitFor(() => expect(location.pathname).toBe('/1/list/sent'))
  })
  it('closes direct section links to inbox', () => {
    history.replaceState({}, '', '/settings/accounts')
    closeSettings()
    expect(location.pathname).toBe('/0/inbox')
  })
})
it('maps both independent theme inputs across all six stored settings and updates the native theme', () => {
  const setTheme = vi.fn().mockResolvedValue(undefined)
  window.NativeApi = { getServerBaseUrl: () => '', ...{ setTheme } }
  render(
    <>
      <ThemeBinding id="a" />
      <ThemePicker id="a" />
    </>,
  )
  for (const start of Object.values(matrix).flatMap(Object.values) as Theme[]) {
    const [style, appearance] = choices(start)
    for (const [label, a] of [
      ['Match System', 'auto'],
      ['Light', 'light'],
      ['Dark', 'dark'],
    ] as const) {
      act(() => settings.update('a', { theme: start }))
      fireEvent.click(screen.getByLabelText(label))
      expect(settings.theme('a')).toBe(matrix[style][a])
    }
    for (const [label, s] of [
      ['Classic', 'classic'],
      ['Superhuman', 'superhuman'],
    ] as const) {
      act(() => settings.update('a', { theme: start }))
      fireEvent.click(screen.getByLabelText(label))
      expect(settings.theme('a')).toBe(matrix[s][appearance])
      expect(document.body.classList.contains('Theme-dark')).toBe(
        s === 'superhuman' && appearance === 'dark',
      )
    }
  }
  expect(setTheme).toHaveBeenCalledWith('origin-auto')
})
it('stores signatures independently per alias and across store instances', () => {
  render(<Signature account={account} />)
  const box = screen.getByRole('textbox', { name: 'Signature' })
  box.textContent = 'Alex'
  fireEvent.input(box)
  fireEvent.change(screen.getByLabelText('Signature for:'), {
    target: { value: 'work@example.com' },
  })
  expect(box.textContent).toBe('')
  box.textContent = 'Alex at work'
  fireEvent.input(box)
  const stored = new SettingsStore().account('a')
  expect(stored.signatures).toEqual({
    'alex@example.com': 'Alex',
    'work@example.com': 'Alex at work',
  })
})
it('validates reserved or duplicate splits and saves a new query over the service', async () => {
  const writes: SplitInbox[] = []
  const rt = runtime((_p, m, body) => {
    if (m === 'POST') {
      writes.push(body as SplitInbox)
      return body
    }
    return []
  })
  provider(rt, <Splits id="a" section="split-inbox" close={() => {}} />)
  fireEvent.click(await screen.findByText('New Split Inbox'))
  const save = screen.getByText('Create') as HTMLButtonElement
  expect(save.disabled).toBe(true)
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'VIP' } })
  fireEvent.change(screen.getByLabelText('Definition'), {
    target: { value: 'from:alex' },
  })
  fireEvent.click(save)
  expect(screen.getByRole('alert').textContent).toMatch(/already exists/)
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Work' } })
  fireEvent.click(
    screen.getByRole('switch', { name: 'Hide this Split Inbox when empty' }),
  )
  fireEvent.click(save)
  await screen.findByText('Work')
  expect(writes[0]).toMatchObject({
    name: 'Work',
    hideWhenEmpty: true,
    rule: { kind: 'query', query: 'from:alex' },
  })
  expect(validateSplit('work', 'from:b', writes)).toMatch(/already exists/)
})
it('lists the built-in splits and hides empty ones individually or together', async () => {
  const team: SplitInbox = {
    id: 'team',
    accountId: 'a',
    name: 'Team',
    position: 0,
    hideWhenEmpty: false,
    rule: { kind: 'query', query: 'from:example.com' },
  }
  const writes: SplitInbox[] = []
  const rt = runtime((path, m, body) => {
    if (m === 'POST') {
      writes.push(body as SplitInbox)
      return body
    }
    return path.endsWith('/splits') ? [team] : []
  })
  const view = provider(
    rt,
    <Splits id="a" section="split-inbox" close={() => {}} />,
  )
  await screen.findByText('Team')
  for (const name of ['Inbox', 'Important', 'Other']) screen.getByText(name)
  fireEvent.click(screen.getByText('Inactive'))
  expect(screen.queryByText('Important')).toBeNull()
  screen.getByText('When you turn off a Split, it will appear here.')
  view.unmount()
  provider(
    rt,
    <Splits id="a" section="hide-empty-split-inboxes" close={() => {}} />,
  )
  const other = (await screen.findByLabelText('Other')) as HTMLInputElement
  expect(screen.queryByLabelText('Important')).toBeNull()
  fireEvent.click(other)
  expect(new SettingsStore().account('a').flags.hideOtherWhenEmpty).toBe(true)
  fireEvent.click(screen.getByText('Select all'))
  await screen.findByText('Unselect all')
  expect(other.checked).toBe(true)
  expect(writes).toEqual([{ ...team, hideWhenEmpty: true }])
})
it('saves the snippet shortcut, escaped body and inserted variable', async () => {
  let saved: Snippet | undefined
  const rt = runtime((_p, m, body) => {
    if (m === 'POST') {
      saved = body as Snippet
      return body
    }
    return []
  })
  provider(rt, <Snippets id="a" close={() => {}} />)
  fireEvent.click(await screen.findByText('Create Snippet'))
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Thanks' },
  })
  fireEvent.change(screen.getByLabelText('Shortcut'), {
    target: { value: ';ty' },
  })
  fireEvent.change(screen.getByLabelText('Message'), {
    target: { value: 'Hi <friend> ' },
  })
  fireEvent.click(screen.getByText('{first_name}'))
  fireEvent.click(screen.getByText('Save'))
  await screen.findByText('Thanks')
  expect(saved).toMatchObject({
    shortcut: ';ty',
    bodyHtml: 'Hi &lt;friend&gt; {first_name}',
  })
})
describe('account connection', () => {
  it('shows an error, retries, reopens the browser, cancels and completes on accounts.changed', async () => {
    const openExternal = vi.fn().mockResolvedValue(undefined),
      pending = vi.fn().mockResolvedValue(undefined)
    window.NativeApi = {
      getServerBaseUrl: () => '',
      ...{ openExternal, setPendingAuthProvider: pending },
    }
    const added = { ...account, id: 'b', email: 'other@example.com' },
      done = vi.fn()
    let attempts = 0
    const rt = runtime((p, m) => {
      if (p === '/api/accounts') return [account, added]
      expect([m, p]).toEqual(['POST', '/api/accounts/google/start'])
      return attempts++
        ? { url: 'https://accounts.google.com/o/oauth2/auth' }
        : new Response('Google OAuth unavailable', { status: 503 })
    })
    provider(rt, <AuthButtons onConnected={done} />)
    const start = () => fireEvent.click(screen.getByText('Sign in with Google'))
    start()
    await screen.findByRole('alert')
    start()
    fireEvent.click(await screen.findByText('Open browser again'))
    expect(openExternal).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByText('Cancel'))
    expect(done).not.toHaveBeenCalled()
    start()
    await screen.findByText('Open browser again')
    act(() => rt.bus.emit({ type: 'accounts.changed' }))
    await waitFor(() => expect(done).toHaveBeenCalledWith(added))
    expect(pending).toHaveBeenLastCalledWith(null)
  })
  it('gates login on a loaded, empty account list', () => {
    const rt = runtime()
    const content = (ready: boolean) => (
      <DataContext.Provider value={rt}>
        <FirstRunGate ready={ready}>Inbox content</FirstRunGate>
      </DataContext.Provider>
    )
    const { rerender } = render(content(false))
    expect(screen.queryByText('Sign in with Google')).toBeNull()
    rerender(content(true))
    expect(screen.getByText('Inbox content')).toBeTruthy()
    act(() => rt.accounts.setState({ items: [] }))
    expect(screen.getByText('Sign in with Google')).toBeTruthy()
    expect(
      (screen.getByText('Sign in with Microsoft') as HTMLButtonElement)
        .disabled,
    ).toBe(true)
  })
})
it('ignores an OAuth start response after cancellation', async () => {
  let release!: (r: Response) => void
  const fetcher = vi.fn(
    () =>
      new Promise<Response>((resolve) => {
        release = resolve
      }),
  )
  const rt = new Runtime(new Client('http://localhost:7777', fetcher))
  const openExternal = vi.fn().mockResolvedValue(undefined)
  window.NativeApi = {
    getServerBaseUrl: () => '',
    ...{
      openExternal,
      setPendingAuthProvider: vi.fn().mockResolvedValue(undefined),
    },
  }
  provider(rt, <AuthButtons onConnected={vi.fn()} />)
  fireEvent.click(screen.getByText('Sign in with Google'))
  await waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1))
  fireEvent.click(screen.getByText('Cancel'))
  await act(async () =>
    release(Response.json({ url: 'https://accounts.google.com' })),
  )
  expect(openExternal).not.toHaveBeenCalled()
  expect(screen.getByText('Sign in with Google')).toBeTruthy()
})
it('starts setup after first-run OAuth and keeps state for a renderer reload', async () => {
  const rt = runtime((path) =>
    path === '/api/accounts'
      ? [account]
      : path.endsWith('start')
        ? { url: 'https://accounts.google.com/o/oauth2/auth' }
        : [],
  )
  rt.accounts.setState({ items: [] })
  window.NativeApi = {
    getServerBaseUrl: () => '',
    ...{
      openExternal: vi.fn().mockResolvedValue(undefined),
      setPendingAuthProvider: vi.fn().mockResolvedValue(undefined),
      setTheme: vi.fn().mockResolvedValue(undefined),
    },
  }
  const stop = rt.bus.subscribe((event) => {
    if (event.type === 'accounts.changed') void rt.loadAccounts()
  })
  const gate = <FirstRunGate ready>Signed in</FirstRunGate>
  provider(rt, gate)
  fireEvent.click(screen.getByText('Sign in with Google'))
  await screen.findByText('Open browser again')
  act(() => rt.bus.emit({ type: 'accounts.changed' }))
  await screen.findByRole('heading', { name: 'Theme' })
  fireEvent.click(screen.getByText('Next'))
  await screen.findByText('Your ideal Split Inbox setup')
  cleanup()
  provider(rt, gate)
  await screen.findByText('Your ideal Split Inbox setup')
  stop()
})
