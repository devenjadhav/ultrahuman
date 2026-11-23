import {
  header,
  parseMail,
  record,
  type Box,
  type Message,
  type Label,
  type Change,
} from './model.ts'
import { calendar } from './calendar.ts'
import { search, view, fail, required, pager } from './query.ts'
import { address, names } from './seed/index.ts'
type Body = Record<string, unknown>
export function object(v: unknown): Body {
  if (typeof v !== 'object' || !v || Array.isArray(v))
    return fail(400, 'Expected a JSON object')
  return v as Body
}
function strings(v: unknown): string[] {
  if (v === undefined) return []
  if (!Array.isArray(v) || !v.every((x) => typeof x === 'string'))
    return fail(400, 'Expected an array of strings')
  return [...new Set(v as string[])]
}
export function api(box: Box, clock: () => number) {
  box.vacation ??= { enableAutoReply: false }
  const sendAs: Body = (box.sendAs ??= {
    sendAsEmail: box.user,
    isPrimary: true,
    isDefault: true,
    verificationStatus: 'accepted',
  })
  const page = pager()
  const all = () => Object.values(box.messages)
  const get = (id: string) =>
    required(Object.hasOwn(box.messages, id) ? box.messages[id] : undefined)
  const summary = ({ id, threadId }: Message) => ({ id, threadId })
  function labels(v: unknown) {
    const ids = strings(v)
    if (ids.some((id) => !Object.hasOwn(box.labels, id)))
      fail(400, 'Invalid label')
    return ids
  }
  function modify(m: Message, add: string[], remove: string[]) {
    for (const [kind, changes] of [
      ['labelsRemoved', remove.filter((id) => m.labelIds.includes(id))],
      ['labelsAdded', add.filter((id) => !m.labelIds.includes(id))],
    ] as const) {
      if (!changes.length) continue
      m.labelIds =
        kind === 'labelsAdded'
          ? [...m.labelIds, ...changes]
          : m.labelIds.filter((id) => !changes.includes(id))
      record(box, m, kind, changes)
    }
  }
  function erase(m: Message) {
    record(box, m, 'messagesDeleted', [])
    delete box.messages[m.id]
    for (const [d, id] of Object.entries(box.drafts))
      if (id === m.id) delete box.drafts[d]
  }
  function make(
    body: Body,
    tags: string[],
    dateHeader = false,
    fallback?: string,
  ) {
    if (
      typeof body.raw !== 'string' ||
      !body.raw ||
      !/^[\w-]+={0,2}$/.test(body.raw)
    )
      return fail(400, 'Expected base64url raw message')
    const id = (++box.seq).toString(16)
    const m = parseMail(
      Buffer.from(body.raw, 'base64url'),
      id,
      id,
      tags,
      clock(),
    )
    const h = (name: string) => header(m.payload.headers, name)
    const subj = (m: Message) =>
      header(m.payload.headers, 'subject')
        .replace(/^(?:\s*(?:re|fw|fwd):\s*)+/i, '')
        .trim()
        .toLowerCase()
    const refs: string[] =
      (h('In-Reply-To') + ' ' + h('References')).match(/<[^>]+>/g) ?? []
    const parent = all()
      .reverse()
      .find(
        (x) =>
          refs.includes(header(x.payload.headers, 'message-id')) &&
          subj(m) === subj(x),
      )
    const explicit = body.threadId ?? fallback
    if (explicit && !all().some((x) => x.threadId === explicit))
      fail(404, 'Thread not found')
    m.threadId = String(
      explicit ??
        parent?.threadId ??
        (/^re:/i.test(h('Subject'))
          ? all()
              .reverse()
              .find((x) => subj(m) === subj(x))?.threadId
          : undefined) ??
        id,
    )
    if (dateHeader && Number.isFinite(Date.parse(h('date'))))
      m.internalDate = String(Date.parse(h('date')))
    box.messages[id] = m
    record(box, m, 'messagesAdded', [])
    return m
  }
  return function route(method: string, u: URL, b: Body): unknown {
    if (u.pathname.startsWith('/calendar/v3/'))
      return calendar(box, clock(), method, u, b)
    const p = u.searchParams
    if (
      [
        '/userinfo',
        '/oauth2/v2/userinfo',
        '/oauth2/v3/userinfo',
        '/v1/userinfo',
      ].includes(u.pathname) &&
      method === 'GET'
    )
      return {
        id: 'mock-user',
        sub: 'mock-user',
        name: 'You',
        email: box.user,
        email_verified: true,
        verified_email: true,
      }
    if (
      ['/v1/people/me/connections', '/v1/otherContacts'].includes(u.pathname) &&
      method === 'GET'
    ) {
      const other = u.pathname.endsWith('otherContacts')
      const people = (other ? names.slice(4) : names.slice(0, 4)).map(
        (n, i) => ({
          resourceName: (other ? 'otherContacts/' : 'people/') + 'c' + i,
          names: [{ displayName: n }],
          emailAddresses: [{ value: address(n).split('<')[1]!.slice(0, -1) }],
        }),
      )
      const result = page(u, people, (x) => x.resourceName, 'pageSize')
      return {
        [other ? 'otherContacts' : 'connections']: result.items,
        nextPageToken: result.nextPageToken,
        totalPeople: other ? undefined : result.total,
        totalItems: other ? undefined : result.total,
        totalSize: other ? result.total : undefined,
      }
    }
    const path =
      /^\/gmail\/v1\/users\/([^/]+)\/([^/]+)(?:\/([^/]+))?(?:\/([^/]+))?(?:\/([^/]+))?$/.exec(
        u.pathname,
      )
    if (!path || !['me', box.user].includes(decodeURIComponent(path[1]!)))
      return fail(404, 'Unknown resource')
    const [, , resource, id = '', action = '', attachment = ''] = path
    const op = method + ' ' + resource
    if (resource === 'settings' && id === 'sendAs') {
      if (method === 'GET' && !action) return { sendAs: [sendAs] }
      if (method === 'PATCH' && decodeURIComponent(action) === box.user) {
        Object.assign(sendAs, b)
        return sendAs
      }
    }
    if (resource === 'settings' && id === 'vacation') {
      if (method === 'PUT') box.vacation = { ...b }
      if (method === 'PUT' || method === 'GET') return box.vacation
    }
    if (op === 'GET profile' && !id)
      return {
        emailAddress: box.user,
        messagesTotal: all().length,
        threadsTotal: new Set(all().map((x) => x.threadId)).size,
        historyId: String(box.cursor),
      }
    if (
      (action && !['messages', 'threads'].includes(resource!)) ||
      (attachment && action !== 'attachments')
    )
      return fail(404, 'Unknown resource')
    if (
      p.has('format') &&
      !['full', 'minimal', 'metadata', 'raw'].includes(p.get('format')!)
    )
      return fail(400, 'Invalid format')
    if (op === 'POST watch' && !id)
      return {
        historyId: String(box.cursor),
        expiration: String(clock() + 7 * 86400000),
      }
    if (op === 'POST stop' && !id) return {}
    if (resource === 'labels') {
      if (method === 'GET' && !id) return { labels: Object.values(box.labels) }
      const label = id
        ? required(Object.hasOwn(box.labels, id) ? box.labels[id] : undefined)
        : undefined
      if (method === 'GET' && label) {
        const messages = all().filter((m) => m.labelIds.includes(id)),
          unread = messages.filter((m) => m.labelIds.includes('UNREAD'))
        return {
          ...label,
          messagesTotal: messages.length,
          messagesUnread: unread.length,
          threadsTotal: new Set(messages.map((m) => m.threadId)).size,
          threadsUnread: new Set(unread.map((m) => m.threadId)).size,
        }
      }
      if (label?.type === 'system') fail(400, 'System label cannot be changed')
      if (method === 'DELETE' && label) {
        for (const m of all()) modify(m, [], [id])
        box.cursor++
        delete box.labels[id]
        return
      }
      if (
        (!id && method === 'POST') ||
        (label && ['PATCH', 'PUT'].includes(method))
      ) {
        const name = b.name ?? label?.name
        if (typeof name !== 'string' || !name.trim())
          return fail(400, 'Missing label name')
        if (
          Object.values(box.labels).some(
            (l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase(),
          )
        )
          fail(409, 'Label already exists')
        const item: Label = {
          ...label,
          id: id || 'Label_' + ++box.seq,
          type: 'user',
          name,
        }
        for (const prop of [
          'color',
          'messageListVisibility',
          'labelListVisibility',
        ] as const)
          if (b[prop] !== undefined) Object.assign(item, { [prop]: b[prop] })
        box.cursor++
        return (box.labels[item.id] = item)
      }
    }
    if (op === 'GET history' && !id) {
      const start = Number(p.get('startHistoryId'))
      if (!p.has('startHistoryId')) fail(400, 'Missing startHistoryId')
      if (
        !Number.isSafeInteger(start) ||
        start < box.floor ||
        start > box.cursor
      )
        fail(404, 'History ID unavailable')
      const types: Record<Change, string> = {
        messagesAdded: 'messageAdded',
        messagesDeleted: 'messageDeleted',
        labelsAdded: 'labelAdded',
        labelsRemoved: 'labelRemoved',
      }
      const filter = p.getAll('historyTypes'),
        label = p.get('labelId')
      const events = box.history.filter(
        (e) =>
          e.id > start &&
          (!filter.length || filter.includes(types[e.kind])) &&
          (!label ||
            e.labels.includes(label) ||
            e.message.labelIds.includes(label)),
      )
      const result = page(
        u,
        events,
        (e) => String(e.id),
        'maxResults',
        box.cursor,
      )
      return {
        historyId: String(result.watermark),
        history: result.items.map((e) => ({
          id: String(e.id),
          messages: [e.message],
          [e.kind]: [
            {
              message: e.message,
              ...(e.kind.startsWith('labels') ? { labelIds: e.labels } : {}),
            },
          ],
        })),
        nextPageToken: result.nextPageToken,
      }
    }
    if (resource === 'drafts') {
      const draft = (d: string) => ({
        id: d,
        message: summary(get(box.drafts[d]!)),
      })
      if (method === 'GET' && !id) {
        const byMessage = new Map(
          Object.entries(box.drafts).map(([draft, id]) => [id, draft]),
        )
        const drafts = search(box, p, clock()).flatMap(
          (m) => byMessage.get(m.id) ?? [],
        )
        const r = page(u, drafts, (x) => x)
        return {
          drafts: r.items.map(draft),
          nextPageToken: r.nextPageToken,
          resultSizeEstimate: r.total,
        }
      }
      if (method === 'POST' && !id) {
        const m = make(object(b.message), ['DRAFT'])
        const d = 'r' + m.id
        box.drafts[d] = m.id
        return { id: d, message: view(m, p) }
      }
      const d = id === 'send' ? String(b.id) : id
      const old = get(
        required(Object.hasOwn(box.drafts, d) ? box.drafts[d] : undefined),
      )
      if (method === 'GET') return { id: d, message: view(old, p) }
      if (method === 'DELETE') {
        erase(old)
        return
      }
      if (method === 'PUT' || (method === 'POST' && id === 'send')) {
        const send = id === 'send'
        const m = make(
          send && !b.message ? { raw: old.raw } : object(b.message),
          [send ? 'SENT' : 'DRAFT'],
          false,
          old.threadId,
        )
        erase(old)
        if (send) return view(m, p)
        box.drafts[d] = m.id
        return { id: d, message: view(m, p) }
      }
    }
    if (resource === 'threads' || resource === 'messages') {
      const threads = resource === 'threads'
      if (method === 'GET' && !id) {
        const rows = search(box, p, clock())
        const seen = new Set<string>()
        const unique = threads
          ? rows.filter((m) => !seen.has(m.threadId) && seen.add(m.threadId))
          : rows
        const r = page(u, unique, (m) => (threads ? m.threadId : m.id))
        return {
          [resource]: r.items.map((m) =>
            threads
              ? {
                  id: m.threadId,
                  snippet: m.snippet,
                  historyId: box.threadHistory[m.threadId],
                }
              : summary(m),
          ),
          nextPageToken: r.nextPageToken,
          resultSizeEstimate: r.total,
        }
      }
      if (
        !threads &&
        method === 'POST' &&
        ['', 'send', 'import', 'insert'].includes(id)
      ) {
        return view(
          make(
            b,
            id === 'send'
              ? [...labels(b.labelIds), 'SENT']
              : labels(b.labelIds),
            p.get('internalDateSource') === 'dateHeader',
          ),
          p,
        )
      }
      if (!threads && method === 'POST' && id === 'batchModify') {
        const rows = strings(b.ids).map(get),
          add = labels(b.addLabelIds),
          remove = labels(b.removeLabelIds)
        for (const m of rows) modify(m, add, remove)
        return
      }
      const rows = threads
        ? all()
            .filter((m) => m.threadId === id)
            .sort((a, b) => +a.internalDate - +b.internalDate)
        : [get(id)]
      const first = required(rows[0])
      if (method === 'GET' && !threads && action === 'attachments') {
        const data = required(
          Object.hasOwn(first.attachments, attachment)
            ? first.attachments[attachment]
            : undefined,
        )
        return { data, size: Buffer.from(data, 'base64url').length }
      }
      if (method === 'DELETE' && !action) {
        rows.forEach(erase)
        return
      }
      if (
        method === 'POST' &&
        ['trash', 'untrash', 'modify'].includes(action)
      ) {
        if (action === 'modify') {
          const add = labels(b.addLabelIds),
            remove = labels(b.removeLabelIds)
          for (const m of rows) modify(m, add, remove)
        } else
          for (const m of rows) {
            if (action === 'trash' && !m.labelIds.includes('TRASH')) {
              m.trashRestore = m.labelIds.filter(
                (l) => l === 'INBOX' || l === 'SPAM',
              )
              modify(m, ['TRASH'], m.trashRestore)
            } else if (action === 'untrash' && m.labelIds.includes('TRASH')) {
              modify(m, m.trashRestore ?? ['INBOX'], ['TRASH'])
              delete m.trashRestore
            }
          }
      } else if (method !== 'GET' || action) return fail(404, 'Unknown method')
      return threads
        ? {
            id,
            historyId: box.threadHistory[id],
            messages: rows.map((m) => view(m, p)),
          }
        : view(first, p)
    }
    return fail(404, 'Unknown method')
  }
}
