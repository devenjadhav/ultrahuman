// @vitest-environment jsdom
import { Client } from '../../data/api/client'
import { Runtime } from '../../data/runtime'
import { DataContext } from '../../data/hooks'
import { useContactProfile } from './profile'
import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react'
import { Avatar, avatarColor, avatarInitials } from '@ultrahuman/ui'
import { ContactName, displayName, type ContactNameProps } from './ContactName'
import { preferences } from '../../data/preferences'
import {
  ContactPaneView,
  ExternalLink,
  type PaneViewProps,
} from './ContactPane'
import { ContactSelectorItem } from './ContactPicker'
import { recentThreadsQuery } from './profile'
afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
})
describe('profile avatar', () => {
  it.each([
    ['Alex', 'A', 'blush'],
    ['É', 'É', 'wine'],
    ['', 'Z', 'thistle'],
  ])('colors and initials for %s', (name, initial, color) => {
    expect(avatarInitials(name || undefined, 'zoe@example.org')).toBe(initial)
    expect(avatarColor(name)).toBe(color)
  })
  it('honors a valid stored account color and keeps the initial until the image loads', () => {
    localStorage.setItem('Alex:accountColor', 'leaf')
    expect(avatarColor('Alex')).toBe('leaf')
    render(
      <Avatar name="Alex" src="unavailable.png" fallback={{ initial: {} }} />,
    )
    expect(screen.getByText('A')).toBeTruthy()
  })
})
const variants: [Partial<ContactNameProps>, string][] = [
  [{}, 'Mina'],
  [{ isMe: true }, 'Me'],
  [{ format: 'firstname', isMe: true }, 'Mina'],
  [{ format: 'lastname' }, 'Patel'],
  [{ format: 'fullname-for-all', isMe: true }, 'Mina Patel'],
  [{ format: 'first-last-initial' }, 'Mina P'],
  [{ format: 'fullname-excluding-me', isMe: true }, 'Me'],
  [{ name: 'Patel, Mina' }, 'Mina'],
  [{ name: 'Dr. Mina Patel' }, 'Dr. Mina'],
  [{ name: 'Mina "Min" Patel' }, 'Min'],
  [{ name: 'A Patel' }, 'A Patel'],
  [{ name: 'The Reading Group' }, 'The Reading Group'],
  [{ email: 'support@example.org' }, 'Mina Patel'],
  [{ name: undefined }, 'mina'],
  [{ name: undefined, email: '' }, 'Unknown'],
]
it.each(variants)('formats %o', (props, want) =>
  expect(
    displayName({ email: 'mina@example.org', name: 'Mina Patel', ...props }),
  ).toBe(want),
)
it('applies full names only to a reading-pane sender', () => {
  const original = preferences.getState()
  try {
    preferences.setState({ ...original, ...{ showSenderFullNames: true } })
    const { rerender } = render(
      <ContactName messageSender name="Mina Patel" email="m@test.org" />,
    )
    expect(screen.getByText('Mina Patel')).toBeTruthy()
    rerender(<ContactName name="Mina Patel" email="m@test.org" />)
    expect(screen.getByText('Mina')).toBeTruthy()
  } finally {
    preferences.setState(original, true)
  }
})
const pane: PaneViewProps = {
  email: 'a@gmail.com',
  accountId: 'test',
  recentThreads: [],
  onThread: vi.fn(),
  onSearch: vi.fn(),
}
it('shows only available sections and hides the pane when collapsed', () => {
  const view = render(<ContactPaneView {...pane} loading />)
  expect(screen.getByText('Searching contacts')).toBeTruthy()
  expect(screen.queryByText('Mail')).toBeNull()
  expect(screen.queryByRole('link')).toBeNull()
  view.rerender(<ContactPaneView {...pane} collapsed />)
  expect(screen.queryByRole('complementary')).toBeNull()
})
it('renders profile fields, four other threads and actionable intent', () => {
  const times = Array.from({ length: 7 }, (_, i) => ({
    id: String(i),
    subject: i ? 'Thread ' + i : '',
    lastMessageAt: 0,
  }))
  const onIntent = vi.fn(),
    onThread = vi.fn()
  const view = render(
    <ContactPaneView
      {...pane}
      currentThread="1"
      recentThreads={times}
      contact={{
        id: '1',
        accountId: 'test',
        name: 'Aria',
        email: pane.email,
        company: 'Studio',
        location: 'Berlin, Germany',
        twitter: '@aria',
        score: 1,
        sentCount: 1,
        receivedCount: 2,
        likelyNonPerson: false,
      }}
      onIntent={onIntent}
      onThread={onThread}
    />,
  )
  expect(screen.getByText('Berlin').getAttribute('href')).toContain(
    'Berlin%2C%20Germany',
  )
  expect(screen.getByText('1 sent · 2 received')).toBeTruthy()
  expect(screen.getByText('X').closest('a')?.href).toBe('https://x.com/aria')
  expect(screen.queryByText('Thread 1')).toBeNull()
  expect(screen.queryByText('Thread 5')).toBeNull()
  fireEvent.click(screen.getByText('(no subject)'))
  expect(onThread).toHaveBeenCalledWith('0')
  fireEvent.click(screen.getByText('Instant Intro'))
  expect(onIntent).toHaveBeenCalledWith({
    type: 'instant-intro',
    accountId: 'test',
    email: pane.email,
  })
  view.rerender(<ContactPaneView {...pane} isMe recentThreads={times} />)
  expect(screen.queryByText('Mail')).toBeNull()
})
it('uses a normalized participant query', () =>
  expect(recentThreadsQuery(' A+B@Example.org ')).toBe(
    'from:a+b@example.org OR to:a+b@example.org',
  ))
it('uses browser links or the native bridge and excludes non-web protocols', () => {
  render(
    <>
      <ExternalLink href="http://twitter.com/aria">Social</ExternalLink>
      <ExternalLink href="javascript:void(0)">Invalid</ExternalLink>
    </>,
  )
  const link = screen.getByRole('link') as HTMLAnchorElement
  expect(link.target).toBe('_blank')
  expect(link.href).toBe('https://x.com/aria')
  expect(screen.queryByText('Invalid')).toBeNull()
  const openExternal = vi.fn()
  vi.stubGlobal('NativeApi', { openExternal })
  expect(fireEvent.click(link)).toBe(false)
  expect(openExternal).toHaveBeenCalledWith(link.href)
})
it('highlights matching parts of both selector cells and selects the original contact', () => {
  const contact = { name: 'Zoë Hart', email: 'zoe@example.org' }
  const select = vi.fn()
  const view = render(
    <ContactSelectorItem
      contact={contact}
      query="find zoe"
      onSelect={select}
    />,
  )
  expect(
    Array.from(view.container.querySelectorAll('strong'), (n) => n.textContent),
  ).toEqual(['Zoë', 'zoe'])
  fireEvent.click(screen.getByRole('option'))
  expect(select).toHaveBeenCalledWith(contact)
})
it('copies the email and confirms completion', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
  render(
    <ContactPaneView
      {...pane}
      contact={{
        email: pane.email,
        id: 'a',
        name: 'Aria',
        accountId: 'test',
        score: 0,
        sentCount: 0,
        receivedCount: 0,
        likelyNonPerson: false,
      }}
    />,
  )
  fireEvent.click(screen.getByRole('button', { name: 'Copy ' + pane.email }))
  await waitFor(() =>
    expect(screen.getByRole('status').textContent).toContain(
      'copied to clipboard',
    ),
  )
  expect(writeText).toHaveBeenCalledWith(pane.email)
})

it('serves a cached exact contact immediately and keeps accounts separate', async () => {
  const calls: string[] = []
  const client = new Client('http://test.local', async (input) => {
    const url = new URL(String(input))
    calls.push(url.pathname)
    const account = url.pathname.split('/')[2]
    if (url.pathname.endsWith('/search') || url.pathname.endsWith('/threads'))
      return Response.json({ threads: [], totalEstimate: 0 })
    return Response.json([
      { email: 'other@example.org', name: 'Other' },
      { email: 'mina@example.org', name: 'Mina ' + account },
    ])
  })
  const runtime = new Runtime(client)
  function Consumer({ id }: { id: string }) {
    const profile = useContactProfile('Mina@example.org', id)
    return (
      <output>
        {profile.contact?.name || (profile.loading ? 'Loading' : 'Missing')}
      </output>
    )
  }
  const show = (id: string) => (
    <DataContext.Provider value={runtime}>
      <Consumer id={id} />
    </DataContext.Provider>
  )
  const view = render(show('first'))
  await screen.findByText('Mina first')
  view.rerender(show('second'))
  expect(screen.queryByText('Mina first')).toBeNull()
  await screen.findByText('Mina second')
  view.rerender(show('first'))
  expect(screen.getByText('Mina first')).toBeTruthy()
  expect(calls.filter((p) => p === '/api/first/contacts')).toHaveLength(1)
})

it.each([true, false])('uses the provider only for an empty recent-mail index (cached=%s)', async (cached) => {
  const searches: string[] = []
  const seen: string[] = []
  const client = new Client('http://test.local', async input => {
    const url = new URL(String(input))
    const thread = { id: 'recent', subject: 'Meeting notes' }
    if (url.pathname.endsWith('/contacts')) return Response.json([])
    if (url.pathname.endsWith('/search')) {
      searches.push(url.searchParams.get('q')!)
      return Response.json({ threads: [thread] })
    }
    seen.push(url.pathname + url.search)
    return Response.json({ threads: cached ? [thread] : [] })
  })
  const runtime = new Runtime(client)
  function Consumer() {
    const profile = useContactProfile('Mina@Example.org', 'first')
    return <output>{profile.recentThreads[0]?.subject}</output>
  }
  render(<DataContext.Provider value={runtime}><Consumer /></DataContext.Provider>)
  await screen.findByText('Meeting notes')
  expect(seen).toEqual(['/api/first/contacts/mina%40example.org/threads?limit=5'])
  expect(searches).toEqual(cached ? [] : ['from:mina@example.org OR to:mina@example.org'])
})
