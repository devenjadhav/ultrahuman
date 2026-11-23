import { MessageBarProvider } from '@ultrahuman/ui'
import '@ultrahuman/ui/styles.css'
import { ThemeProvider } from '@ultrahuman/ui/theme'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore } from 'zustand'
import { DataContext } from '../../../data/hooks'
import { preferences } from '../../../data/preferences'
import {
  ThreadPane,
  useThreadPaneController,
  Nudge,
  type RSVP,
  type Summary,
  type Ticket,
} from '../index'
import { createPreview, examples, account } from './fixtures'
import './preview.css'

const runtime = createPreview()
function Preview() {
  const [id, setId] = useState(examples[0]!.id)
  const [closed, close] = useState(false)
  const [advanceTicket, setAdvanceTicket] = useState<Ticket>()
  useEffect(() => {
    if (!advanceTicket) return
    const timer = setTimeout(
      () => setAdvanceTicket(undefined),
      Math.max(0, advanceTicket.expires - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [advanceTicket])
  const [response, setResponse] = useState<RSVP>()
  const [summaries, setSummaries] = useState<Record<string, Summary>>({})
  const theme = useStore(preferences, (s) => s.theme)
  const controller = useThreadPaneController()
  useEffect(() => runtime.start(false), [])
  function select(next: typeof id) {
    setId(next)
    close(false)
  }
  const current = examples.findIndex((e) => e.id === id)
  function summarize() {
    setSummaries((s) => ({ ...s, [id]: { loading: true } }))
    const summary =
      id === 'proof'
        ? 'Maya needs a paper choice by Thursday.'
        : examples[current]!.subject
    setTimeout(
      () =>
        setSummaries((s) => ({
          ...s,
          [id]: {
            headline: summary,
            detail: (
              <ul>
                <li>{summary}</li>
              </ul>
            ),
            copyText: summary,
          },
        })),
      550,
    )
  }
  return (
    <ThemeProvider setting={theme === 'snow' ? 'light' : 'dark'}>
      <DataContext.Provider value={runtime}>
        <main className="ReaderPreview">
          <nav aria-label="Preview controls">
            <label>
              Conversation{' '}
              <select
                value={id}
                onChange={(e) => {
                  select(e.target.value as typeof id)
                  e.currentTarget.blur()
                }}
              >
                {examples.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.subject}
                  </option>
                ))}
              </select>
            </label>
            {advanceTicket && (
              <button
                onClick={() => {
                  void advanceTicket.undo()
                  setAdvanceTicket(undefined)
                }}
              >
                Undo last action
              </button>
            )}
            <button
              onClick={() =>
                preferences.setState({
                  theme: theme === 'snow' ? 'carbon' : 'snow',
                })
              }
            >
              {theme === 'snow' ? 'Dark' : 'Light'} appearance
            </button>
          </nav>
          {closed ? (
            <section className="Preview-inbox">
              {examples.map((e) => (
                <button key={e.id} onClick={() => select(e.id)}>
                  {e.subject}
                </button>
              ))}
            </section>
          ) : (
            <ThreadPane
              ref={controller}
              accountId={account.id}
              threadId={id}
              standaloneKeys
              onBack={() => close(true)}
              onOpenLabel={() => close(true)}
              onThreadActionCompleted={(action, ticket) => {
                if (
                  [
                    'archive',
                    'snooze',
                    'trash',
                    'spam',
                    'mute',
                    'move',
                  ].includes(action)
                ) {
                  select(examples[(current + 1) % examples.length]!.id)
                  setAdvanceTicket(ticket.canUndo ? ticket : undefined)
                }
              }}
              onNavigateThread={(d) =>
                select(
                  examples[(current + d + examples.length) % examples.length]!
                    .id,
                )
              }
              summary={summaries[id]}
              onSummarize={summarize}
              invites={{
                'invite-0': {
                  subject: 'Coffee and a catch-up',
                  when: 'Friday at 10:00 AM – 10:30 AM',
                  where: 'Studio café',
                  who: ['Maya Lin', 'Alex Morgan'],
                  response,
                },
              }}
              onRsvp={(_, r) => setResponse(r)}
              renderNudge={
                id === 'snoozed' ? (
                  <Nudge onFollowUp={() => controller.current?.reply()} />
                ) : undefined
              }
              renderInlineCompose={(intent) => (
                <div className="Preview-compose">
                  <label>
                    {intent.kind === 'replyAll'
                      ? 'Reply all'
                      : intent.kind === 'reply'
                        ? 'Reply'
                        : 'Forward'}
                    <textarea autoFocus aria-label="Draft body" />
                  </label>
                  <button onClick={() => controller.current?.dismissCompose()}>
                    Close draft
                  </button>
                </div>
              )}
            />
          )}
        </main>
      </DataContext.Provider>
    </ThemeProvider>
  )
}
createRoot(document.getElementById('root')!).render(
  <MessageBarProvider>
    <Preview />
  </MessageBarProvider>,
)
