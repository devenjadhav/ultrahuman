import type {
  Account,
  Attachment,
  Label,
  Message,
  Thread,
  Modifier,
} from '@ultrahuman/core'
import printSpec from './specifications.pdf?raw'
import { Client } from '../../../data/api/client'
import { Runtime } from '../../../data/runtime'
import { apply } from '../../../data/local-rules'

export const account: Account = {
  id: 'atelier',
  provider: 'gmail',
  email: 'alex@fieldwork.example',
  displayName: 'Alex Morgan',
  aliases: [],
  position: 0,
  createdAt: 0,
}
const alex = { name: account.displayName, email: account.email },
  maya = { name: 'Maya Lin', email: 'maya@fieldwork.example' },
  ben = { name: 'Ben Ortiz', email: 'ben@fieldwork.example' }
const now = Date.now()
const definitions = [
  ['proof', 'Spring issue — cover proofs'],
  ['newsletter', 'The Sunday edition'],
  ['letter', 'A note from the studio'],
  ['invite', 'Coffee and a catch-up'],
  ['snoozed', 'Paper samples for the next issue'],
] as const
export const examples = definitions.map(([id, subject]) => ({ id, subject }))
const coverText =
  'Spring issue\n\nUse the second cover for the first print run. Leave the spine uncoated.\n'
function makeFiles(id: string): Attachment[] {
  const canvas = document.createElement('canvas')
  canvas.width = 600
  canvas.height = 400
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#e9e4d0'
  ctx.fillRect(0, 0, 600, 400)
  ctx.fillStyle = '#803727'
  ctx.fillRect(220, 0, 380, 400)
  ctx.fillStyle = '#d2bd88'
  ctx.beginPath()
  ctx.arc(442, 196, 127, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = '#403f32'
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText('FIELDWORK', 22, 40)
  ctx.font = '52px Georgia'
  ctx.fillText('Spring', 18, 230)
  ctx.font = '18px Georgia'
  ctx.fillText('Volume 04', 20, 268)
  const bytes = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]!), (c) =>
    c.charCodeAt(0),
  )
  return [
    new File([bytes], 'Cover proof.png', { type: 'image/png' }),
    new File([coverText], 'Production notes.txt', { type: 'text/plain' }),
  ].map((f, i) => ({
    id: 'proof-' + i,
    messageId: id,
    filename: f.name,
    mimeType: f.type,
    size: f.size,
    isInline: false,
    url: URL.createObjectURL(f),
  }))
}
export function fixtureThread(id: string, subject: string): Thread {
  const lines = [
    'The first set of cover proofs is ready for review.',
    'Thanks, Maya. Can we try the warm paper stock from the last issue?',
    'The printer has both stocks available. I’ll bring the samples tomorrow.',
    'I’ve adjusted the title spacing and lifted the date off the bottom edge.',
    'The new spacing works for me. Let’s use it for the second proof.',
    'Hi Alex,\n\nThe spring cover and production notes are attached. I’d go with the warmer stock — it gives the photograph a little more depth.\n\nCan you send the printer your preference by Thursday?\n\nMaya\n\n> The first set of cover proofs is ready for review.',
  ]
  const messages: Message[] = (
    id === 'proof'
      ? lines
      : [
          id === 'letter'
            ? 'Hi Alex,\n\nI found your sketchbook on the worktable. I’ve put it on the shelf by the window for you.\n\nBen'
            : id === 'invite'
              ? 'See you at the café on Friday.'
              : id === 'snoozed'
                ? 'Shall we revisit the paper samples after the proof arrives?'
                : 'Our reading list for a slow Sunday.',
        ]
  ).map((bodyText, i) => {
    const from =
      id === 'newsletter'
        ? { name: 'Sunday Editions', email: 'letters@sunday.example' }
        : id === 'letter'
          ? ben
          : [maya, alex, ben, maya, alex, maya][i]!
    return {
      id: id + '-' + i,
      accountId: account.id,
      threadId: id,
      from,
      to: [from === alex ? maya : alex],
      cc: id === 'proof' ? [ben] : [],
      bcc: [],
      replyTo: [],
      subject,
      snippet: bodyText.split('\n').filter(Boolean).slice(0, 2).join(' '),
      internalDate: now - (6 - i) * 3600000,
      labelIds: ['INBOX'],
      isUnread: i === 5,
      isDraft: false,
      isSent: from === alex,
      isStarred: false,
      hasAttachments: false,
      attachments: [],
      bodyText,
    }
  })
  const last = messages[messages.length - 1]!
  if (id === 'newsletter') {
    last.bodyHtml =
      '<table width="900"><tr><td><h2>The Sunday edition</h2><p>A selection of books and exhibitions for a quiet afternoon.</p><img src="https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?w=640" alt="From the bookshelf"><p>Until next week,<br>Sunday Editions</p></td></tr></table>'
    last.listUnsubscribe = '<mailto:leave@sunday.example>'
  }
  return {
    id,
    subject,
    accountId: account.id,
    snippet: last.snippet,
    labelIds: ['INBOX', ...(id === 'proof' ? ['studio'] : [])],
    participants: [maya, alex, ben],
    messages,
    firstMessageAt: messages[0]!.internalDate,
    lastMessageAt: last.internalDate,
    messageCount: messages.length,
    unreadCount: messages.filter((m) => m.isUnread).length,
    isInInbox: true,
    isInSpam: false,
    isInTrash: false,
    isImportant: false,
    isStarred: false,
    hasDrafts: false,
    hasAttachments: false,
    meta: id === 'snoozed' ? { snoozedUntil: now + 86400000 } : {},
  }
}
export function previewRuntime(threads: Thread[]) {
  const labels: Label[] = [
    {
      id: 'studio',
      name: 'Studio',
      type: 'user',
      accountId: account.id,
      color: { background: '#e1e5d4', text: '#546047' },
    },
    { id: 'print', name: 'Print', type: 'user', accountId: account.id },
  ]
  const runtime = new Runtime(
    new Client(location.origin, async (input, init) => {
      const path = new URL(String(input)).pathname
      const json = (value: unknown) => Response.json(value)
      if (path === '/api/accounts') return json([account])
      if (path.endsWith('/labels')) return json(labels)
      if (path.includes('/threads/')) {
        const t = threads.find((t) => path.endsWith('/' + t.id))
        return t
          ? json(t)
          : new Response('Conversation not found', { status: 404 })
      }
      if (path.endsWith('/modifiers') && init?.method === 'POST') {
        const modifier: Modifier = JSON.parse(String(init.body))
        if (
          modifier.type === 'createLabel' &&
          !labels.some((l) => l.name === modifier.name)
        )
          labels.push({
            id: modifier.name,
            name: modifier.name,
            type: 'user',
            accountId: account.id,
          })
        for (let i = 0; i < threads.length; i++)
          threads[i] = apply(threads[i]!, modifier) ?? threads[i]!
        const id = crypto.randomUUID()
        setTimeout(
          () =>
            runtime.bus.emit({ type: 'modifier.status', id, status: 'done' }),
          50,
        )
        return json({ id })
      }
      return new Response('', { status: 404 })
    }),
  )
  runtime.accounts.setState({ items: [account] })
  return runtime
}
export function createPreview() {
  const threads = examples.map((e) => fixtureThread(e.id, e.subject))
  const proof = threads[0]!,
    last = proof.messages!.at(-1)!
  last.attachments = [
    ...makeFiles(last.id),
    {
      id: 'specifications',
      messageId: last.id,
      filename: 'Print specifications.pdf',
      mimeType: 'application/pdf',
      size: 741,
      isInline: false,
      url: URL.createObjectURL(
        new Blob([printSpec], { type: 'application/pdf' }),
      ),
    },
  ]
  last.hasAttachments = proof.hasAttachments = true
  return previewRuntime(threads)
}
