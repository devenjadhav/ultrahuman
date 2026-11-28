import type {
  Account,
  Contact,
  Draft,
  DraftShareState,
  ShareDraftRequest,
  Label,
  ListId,
  Message,
  Modifier,
  QueuedModifier,
  Thread,
} from '@ultrahuman/core'
import { Client } from '../api/client'
import { endpoints as url } from '../api/endpoints'
import { EventBus } from '../events'
import { apply, belongs } from '../local-rules'
import { Runtime } from '../runtime'
const people = [
  'Mina Patel',
  'Jon Bell',
  'Amelia Chen',
  'Rosa Lee',
  'Oscar Green',
]
const subjects = [
  'Quarterly planning notes',
  'Dinner this Friday?',
  'Revised illustrations',
  'Your train reservation',
  'Customer interview follow-up',
  'Welcome to the reading group',
  'Launch checklist',
  'Receipts for October',
  'Research schedule',
  'Coffee next week?',
]
export function fakeServer(mailbox?: Account, bus = new EventBus()) {
  const a = mailbox?.id ?? 'demo',
    now = Date.now(),
    base = 'http://local.test'
  const account: Account = mailbox ?? {
    id: a,
    provider: 'gmail',
    email: 'alex@example.com',
    displayName: 'Alex Morgan',
    aliases: [],
    position: 0,
    createdAt: now,
  }
  const contacts: Contact[] = people.map((name, i) => ({
    name,
    email: name.toLowerCase().replace(' ', '.') + '@example.org',
    accountId: a,
    id: 'c' + i,
    score: 9 - i,
    sentCount: i + 1,
    receivedCount: 10 - i,
    likelyNonPerson: false,
  }))
  const threads = new Map<string, Thread>(),
    shares = new Map<string, DraftShareState>(),
    drafts = new Map<string, Draft>(),
    queue = new Map<string, QueuedModifier>()
  const labels: Label[] = [
    'INBOX',
    'STARRED',
    'IMPORTANT',
    'UNREAD',
    'SENT',
    'TRASH',
    'Work',
  ].map((id) => ({
    id,
    name: id,
    type: id === 'Work' ? 'user' : 'system',
    accountId: a,
  }))
  for (let i = 0; i < (mailbox ? 0 : 50); i++) {
    const id = 't' + i,
      contact = contacts[i % 5]!,
      subject =
        subjects[i % 10]! +
        (i >= 10
          ? ' · ' + new Date(now - i * 86400000).toLocaleDateString()
          : ''),
      time = now - i * 3600000
    const labelIds = [
      i % 7 ? 'INBOX' : 'SENT',
      ...(i % 3 ? ['UNREAD'] : []),
      ...(i % 4 ? [] : ['STARRED', 'IMPORTANT', 'Work']),
    ]
    const snippet =
      'Hi Alex, following up on ' +
      subject.toLowerCase() +
      '. Let me know what you think.'
    const message: Message = {
      id: 'm' + i,
      threadId: id,
      accountId: a,
      internalDate: time,
      labelIds,
      from: contact,
      to: [{ email: account.email }],
      cc: [],
      bcc: [],
      replyTo: [],
      subject,
      snippet,
      hasAttachments: false,
      attachments: [],
      isUnread: labelIds.includes('UNREAD'),
      isStarred: labelIds.includes('STARRED'),
      isSent: labelIds.includes('SENT'),
      isDraft: false,
    }
    threads.set(id, {
      id,
      accountId: a,
      subject,
      snippet,
      labelIds,
      participants: [contact],
      lastMessageAt: time,
      firstMessageAt: time,
      messageCount: 1,
      unreadCount: +message.isUnread,
      hasAttachments: false,
      hasDrafts: false,
      isStarred: message.isStarred,
      isImportant: labelIds.includes('IMPORTANT'),
      isInInbox: labelIds.includes('INBOX'),
      isInSpam: false,
      isInTrash: false,
      messages: [message],
      meta: {
        isDone: !labelIds.includes('INBOX'),
        splitId: i % 4 ? 'other' : 'team',
      },
    })
  }
  let revision = 0
  let settings: import('@ultrahuman/core').AccountPreferences = {}
  function mergeSettings(previous: typeof settings, patch: typeof settings) {
    const next = { ...previous, ...patch }
    for (const key of [
      'reminders',
      'notifications',
      'flags',
      'text',
      'toggles',
      'experiments',
      'recentPicks',
      'calendar',
      'signatures',
    ] as const) {
      if (patch[key])
        Object.assign(next, { [key]: { ...previous[key], ...patch[key] } })
    }
    return next
  }
  let history: import('@ultrahuman/core').SearchHistoryEntry[] = []
  const fetcher: typeof fetch = async (input, init) => {
    init?.signal?.throwIfAborted()
    const u = new URL(String(input)),
      p = u.pathname,
      last = decodeURIComponent(p.split('/').at(-1)!),
      q = u.searchParams.get('q') ?? ''
    const json = (v: unknown) => Response.json(v),
      missing = () => new Response('Missing resource', { status: 404 })
    if (p === url.sync(a)) return json({ phase: 'idle', lastSyncedAt: now })
    if (p === url.history(a)) {
      if (init?.method === 'POST') {
        const entry = JSON.parse(String(init.body)) as (typeof history)[number]
        history = [...history, entry]
          .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
          .filter(
            (e, i, all) =>
              all.findIndex((o) => o.value === e.value && o.type === e.type) ===
              i,
          )
          .slice(0, 15)
      }
      return json(history)
    }
    if (p === url.settings(a)) {
      if (init?.method === 'PATCH') {
        const patch = JSON.parse(String(init.body))
        if (revision !== patch.expectedRevision)
          return new Response('Revision changed', { status: 409 })
        settings = mergeSettings(settings, patch.changes)
        revision++
      }
      if (init?.method === 'POST') {
        const patch = JSON.parse(String(init.body)) as typeof settings
        settings = mergeSettings(settings, patch)
        revision++
      }
      return json(init?.method === 'POST' ? settings : { revision, settings })
    }
    if (p === url.accounts) return json([account])
    if (p === url.labels(a))
      return json(
        labels.map((l) => ({
          ...l,
          threadsUnread: [...threads.values()].filter(
            (t) => t.labelIds.includes(l.id) && t.unreadCount,
          ).length,
        })),
      )
    if (p === url.contacts(a, '').split('?')[0])
      return json(
        contacts.filter((c) =>
          (c.name + c.email).toLowerCase().includes(q.toLowerCase()),
        ),
      )
    const contactRoute = /^\/api\/demo\/contacts\/([^/]+)(\/threads)?$/.exec(p)
    if (contactRoute) {
      const email = decodeURIComponent(contactRoute[1]!).toLowerCase()
      const contact = contacts.find((c) => c.email === email)
      const recent = [...threads.values()]
        .filter((t) =>
          t.messages?.some(
            (m) =>
              !m.isDraft &&
              [m.from, ...m.to, ...m.cc, ...m.bcc].some(
                (p) => p.email.toLowerCase() === email,
              ),
          ),
        )
        .sort(
          (l, r) =>
            r.lastMessageAt - l.lastMessageAt || r.id.localeCompare(l.id),
        )
      const rows = recent.map(({ messages, ...summary }) => summary)
      if (!contactRoute[2])
        return contact
          ? json({
              contact: {
                ...contact,
                lastInteractionAt: rows[0]?.lastMessageAt,
              },
              insights: {
                threadCount: rows.length,
                topThreads: rows.slice(0, 5),
                firstSeenAt: rows.at(-1)?.firstMessageAt,
              },
              updatedAt: now,
            })
          : missing()
      const start = Number(u.searchParams.get('cursor') ?? 0),
        end = start + Number(u.searchParams.get('limit') ?? 5)
      return json({
        accountId: a,
        listId: 'contact:' + email,
        threads: rows.slice(start, end),
        nextCursor: end < rows.length ? String(end) : null,
        totalEstimate: rows.length,
        unreadCount: rows.filter((t) => t.unreadCount).length,
      })
    }
    if (p === url.splits(a))
      return json([
        {
          id: 'team',
          accountId: a,
          name: 'Team',
          position: 0,
          hideWhenEmpty: false,
          rule: { kind: 'important' },
        },
      ])
    if (p === url.snippets(a)) return json([])
    if (p === url.drafts(a)) {
      if (init?.method === 'POST') {
        const d: Draft = JSON.parse(String(init.body))
        drafts.set(d.id, d)
        return json(d)
      }
      return json([...drafts.values()])
    }
    if (p === url.shareDraft(a) || p === url.unshareDraft(a)) {
      const body: ShareDraftRequest = JSON.parse(String(init?.body))
      const [, owner, , threadId, , draftId] = body.path.split('/').map(decodeURIComponent)
      const d = draftId && drafts.get(draftId)
      if (!d || owner !== a || (d.threadId ?? 'draft:' + d.id) !== threadId) return missing()
      const share = p === url.shareDraft(a)
      if (share && [...shares.keys()].some((id) => (drafts.get(id)?.threadId ?? 'draft:' + id) === threadId))
        return new Response(null, { status: 409 })
      const container: DraftShareState = share
        ? { draftId: d.id, status: 'team-shared', participants: body.add, name: body.name,
            sharedAt: Date.now(), link: base + '/teams/' + a + '/containers/' + crypto.randomUUID() }
        : { draftId: d.id, status: 'private', participants: [], sharedAt: null, link: null }
      if (share) shares.set(d.id, container)
      else shares.delete(d.id)
      bus.emit({ type: 'threads.changed', accountId: a, threadIds: [threadId!] })
      return json({ container, link: container.link })
    }
    if (p === url.thread(a, last)) {
      const related = [...drafts.values()].filter((d) => (d.threadId ?? 'draft:' + d.id) === last)
      const draft = related[0]
      const t = threads.get(last) ?? (draft && {
        id: last, accountId: a, subject: draft.subject, snippet: '', labelIds: ['DRAFT'],
        participants: draft.to, firstMessageAt: draft.updatedAt, lastMessageAt: draft.updatedAt,
        messageCount: 1, unreadCount: 0, hasAttachments: !!draft.attachments.length, hasDrafts: true,
        isStarred: false, isImportant: false, isInInbox: false, isInSpam: false, isInTrash: false,
        messages: [], meta: {},
      })
      const draftShares = related.flatMap((d) => shares.get(d.id) ?? [])
      return t
        ? json({
            ...t,
            meta: { ...t.meta, draftShares, sharedDraft: draftShares.length > 0 },
            messages: t.messages?.map((m) => ({
              ...m,
              bodyText: m.snippet + '\n\nBest,\n' + m.from.name,
            })),
          })
        : missing()
    }
    const search = p === url.search(a, '').split('?')[0]
    if (search || p === url.list(a, last as ListId)) {
      const l: ListId = search ? `search:${q}` : (last as ListId)
      const rows = [...threads.values()].filter((t) =>
        search
          ? (t.subject + ' ' + t.snippet)
              .toLowerCase()
              .includes(q.toLowerCase())
          : belongs(t, l),
      )
      const start = Number(u.searchParams.get('cursor')),
        end = start + 12
      return json({
        accountId: a,
        listId: l,
        threads: rows.slice(start, end).map(({ messages, ...t }) => t),
        nextCursor: end < rows.length ? String(end) : null,
        totalEstimate: rows.length,
        unreadCount: rows.filter((t) => t.unreadCount > 0).length,
      })
    }
    if (p === url.status(last) && init?.method === 'DELETE')
      return new Response('Modifier replay already started', { status: 409 })
    if (p === url.status(last))
      return queue.has(last) ? json(queue.get(last)) : missing()
    if (p === url.modifiers(a) && init?.method === 'POST') {
      const m: Modifier = JSON.parse(String(init.body)),
        id = crypto.randomUUID(),
        threadIds: string[] = []
      for (const [key, t] of threads) {
        const next = apply(t, m)
        if (next === t) continue
        threadIds.push(key)
        if (next) threads.set(key, next)
        else threads.delete(key)
      }
      if (m.type === 'saveDraft') drafts.set(m.draft.id, m.draft)
      if (m.type === 'sendDraft' || m.type === 'discardDraft') {
        drafts.delete(m.draftId)
        shares.delete(m.draftId)
      }
      if (m.type === 'createLabel')
        labels.push({ id: m.name, name: m.name, accountId: a, type: 'user' })
      const item: QueuedModifier = {
        id,
        modifier: m,
        status: 'pending',
        attempts: 1,
        createdAt: Date.now(),
      }
      queue.set(id, item)
      setTimeout(() => {
        item.status = 'done'
        bus.emit({ type: 'modifier.status', id, status: 'done' })
        bus.emit({ type: 'threads.changed', accountId: a, threadIds })
        bus.emit({ type: 'labels.changed', accountId: a })
      }, 10)
      return json({ id })
    }
    return missing()
  }
  return new Runtime(new Client(base, fetcher), bus)
}
