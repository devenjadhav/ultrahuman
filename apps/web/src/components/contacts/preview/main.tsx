import '@ultrahuman/ui/styles.css'
import { ThemeProvider } from '@ultrahuman/ui/theme'
import { createRoot } from 'react-dom/client'
import { useState } from 'react'
import type { Contact } from '@ultrahuman/core'
import { AccountContext, DataContext } from '../../../data/hooks'
import { Runtime } from '../../../data/runtime'
import { Client } from '../../../data/api/client'
import { ContactPane, ContactPicker } from '../index'
import portrait from './grace-hopper.jpg'

const accountId = 'preview'
const people: Contact[] = [
  {
    name: 'Grace Hopper',
    email: 'grace@navy.example',
    avatarUrl: portrait,
    location: 'Arlington, Virginia',
    title: 'Computer scientist',
    company: 'US Navy',
    linkedin: 'https://www.linkedin.com',
    twitter: '@example',
  },
  {
    name: 'Mina Patel',
    email: 'mina@gmail.com',
    title: 'Design researcher',
    location: 'London, England',
  },
  {
    name: 'Studio Dispatch',
    email: 'newsletter@studio.example',
    likelyNonPerson: true,
  },
  {
    name: 'Alexandria Catherine Montgomery-Wellington',
    email: 'alexandria.montgomery-wellington@research.example',
  },
  {
    name: 'ليلى منصور',
    email: 'layla@design.example',
    location: 'بيروت, لبنان',
  },
].map((c, i) => ({
  accountId,
  id: String(i),
  score: 5 - i,
  sentCount: 9 - i,
  receivedCount: 12 + i,
  lastInteractionAt: Date.now() - 86400000 * (i + 1),
  likelyNonPerson: false,
  ...c,
}))
const runtime = new Runtime(
  new Client('http://preview.local', async (input) => {
    const url = new URL(String(input)),
      q = url.searchParams.get('q')?.toLowerCase() ?? ''
    if (url.pathname.endsWith('/contacts'))
      return Response.json(
        people.filter((c) =>
          (c.name + ' ' + c.email).toLowerCase().includes(q),
        ),
      )
    const recent = /\/contacts\/([^/]+)\/threads$/.exec(url.pathname)
    if (recent || url.pathname.endsWith('/search')) {
      const contact = recent
        ? people.find((c) => c.email === decodeURIComponent(recent[1]!))
        : people.find((c) => q.includes('from:' + c.email))
      const threads =
        contact && !contact.likelyNonPerson
          ? [
              'Notes from our conversation',
              'Friday’s review',
              'Revised schedule',
              '',
            ].map((subject, i) => ({
              id: contact.id + '-' + i,
              accountId,
              subject,
              lastMessageAt: Date.now() - (i + 1) * 86400000,
              labelIds: [],
              participants: [contact],
              meta: {},
              unreadCount: 0,
            }))
          : []
      return Response.json({
        threads,
        nextCursor: null,
        totalEstimate: threads.length,
      })
    }
    return Response.json([])
  }),
)
runtime.accounts.setState({
  items: [
    {
      id: accountId,
      email: 'me@example.com',
      provider: 'gmail',
      displayName: 'Me',
      aliases: [],
      position: 0,
      createdAt: 0,
    },
  ],
})
function Preview() {
  const [email, setEmail] = useState(people[0]!.email),
    [dark, setDark] = useState(false),
    [collapsed, setCollapsed] = useState(false),
    [action, setAction] = useState('')
  return (
    <ThemeProvider setting={dark ? 'dark' : 'light'}>
      <main
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          minHeight: '100vh',
          background: 'var(--origin-color-background-base-default)',
          color: 'var(--origin-color-text-base-default)',
          fontFamily: 'Arial,sans-serif',
        }}
      >
        <div style={{ flex: '1 1 280px', padding: '32px', maxWidth: 620 }}>
          <h1>Contacts</h1>
          <ContactPicker onSelect={(c) => setEmail(c.email)} />
          <label>
            Profile{' '}
            <select
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setAction('')
              }}
            >
              {people.map((c) => (
                <option key={c.email} value={c.email}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <p>
            <label>
              <input
                type="checkbox"
                checked={dark}
                onChange={(e) => setDark(e.target.checked)}
              />{' '}
              Dark theme
            </label>
          </p>
          <button onClick={() => setCollapsed(!collapsed)}>
            {collapsed ? 'Expand profile' : 'Collapse profile'}
          </button>
          <p role="status">{action}</p>
        </div>
        <div style={{ marginLeft: 'auto', height: '100vh' }}>
          <ContactPane
            accountId={accountId}
            email={email}
            collapsed={collapsed}
            onIntent={(i) => setAction(i.type + ' · ' + i.email)}
          />
        </div>
      </main>
    </ThemeProvider>
  )
}
createRoot(document.getElementById('root')!).render(
  <DataContext.Provider value={runtime}>
    <AccountContext.Provider value={accountId}>
      <Preview />
    </AccountContext.Provider>
  </DataContext.Provider>,
)
