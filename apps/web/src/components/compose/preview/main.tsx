import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import type { Draft, Snippet } from '@ultrahuman/core'
import {
  DataContext,
  AccountContext,
  useThread,
  useAccounts,
} from '../../../data/hooks'
import { fakeServer } from '../../../data/dev/fakeServer'
import { ComposeForm } from '../ComposeForm'
import './preview.css'

import.meta.glob(
  [
    '../_tokens.dev.css',
    '../../../../../../packages/ui/src/styles/tokens.css',
    '../../../../../../packages/ui/src/styles/fonts.css',
  ],
  { eager: true },
)
const runtime = fakeServer()
runtime.start(false)
void runtime.loadAccounts().then(() => {
  const [account] = runtime.accounts.getState().items
  if (account)
    runtime.accounts.setState({
      items: [
        {
          ...account,
          aliases: [{ email: 'alex@studio.example', name: 'Alex at Studio' }],
        },
      ],
    })
})
const signatures = { 'alex@studio.example': '<div>Alex Morgan · Studio</div>' }
const snippets: Snippet[] = [
  {
    id: 'thanks',
    name: 'Thank you',
    shortcut: ';thanks',
    bodyHtml: '<div>Thanks for your help, {first_name}!</div>',
    usageCount: 3,
    updatedAt: Date.now(),
  },
]
const examples = [
  'New message',
  'Reply',
  'Reply all',
  'Forward',
  'Popped out',
] as const
const kinds: Draft['kind'][] = ['new', 'reply', 'replyAll', 'forward', 'new']
function Preview() {
  const [index, setIndex] = useState(0),
    [dark, setDark] = useState(false),
    [open, setOpen] = useState(true),
    [generation, setGeneration] = useState(0)
  const thread = useThread('demo', 't1', false),
    account = useAccounts()[0],
    message = thread?.messages?.[0]
  useEffect(() => {
    document.body.className = dark
      ? 'Theme-carbon Theme-dark'
      : 'Theme-snow Theme-light'
    document.body.dataset.originMode = dark ? 'dark' : 'light'
    document.body.dataset.originTheme = 'superhuman'
  }, [dark])
  const reply = index > 0 && index < 4
  function choose(i: number) {
    if (i === index && !open) setGeneration(generation + 1)
    setIndex(i)
    setOpen(true)
  }
  return (
    <>
      <header className="PreviewNav">
        <strong>Compose</strong>
        <nav>
          {examples.map((s, i) => (
            <button
              aria-pressed={index === i}
              key={s}
              onClick={() => choose(i)}
            >
              {s}
            </button>
          ))}
        </nav>
        <button onClick={() => setDark(!dark)}>
          {dark ? 'Light theme' : 'Dark theme'}
        </button>
      </header>
      <main className="PreviewPane">
        {reply && message && (
          <article className="PreviewMessage">
            <h1>{message.subject}</h1>
            <b>{message.from.name}</b>
            <p>{message.bodyText}</p>
          </article>
        )}
        <section className="PreviewCompose">
          {open && account && (!reply || message) ? (
            <ComposeForm
              previewAttachments
              key={index + '-' + generation}
              draftId={'preview-' + index + '-' + generation}
              kind={kinds[index]!}
              message={reply ? message : undefined}
              snippets={snippets}
              signatures={signatures}
              initiallyPoppedOut={index === 4}
              onClose={() => setOpen(false)}
            />
          ) : !open ? (
            <button onClick={() => choose(index)}>Compose again</button>
          ) : null}
        </section>
      </main>
    </>
  )
}
createRoot(document.getElementById('preview')!).render(
  <DataContext.Provider value={runtime}>
    <AccountContext.Provider value="demo">
      <Preview />
    </AccountContext.Provider>
  </DataContext.Provider>,
)
