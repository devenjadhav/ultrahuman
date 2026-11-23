import { header, type Box, type Message } from './model.ts'
export class ApiError extends Error {
  code: number
  constructor(code: number, message: string) {
    super(message)
    this.code = code
  }
}
export function fail(code: number, msg: string): never {
  throw new ApiError(code, msg)
}
export function required<T>(v: T | undefined): T {
  return v ?? fail(404, 'Requested entity was not found.')
}
export function search(box: Box, p: URLSearchParams, now: number) {
  const query = (p.get('q') ?? '').toLowerCase()
  const tokens = query.match(/(?:[^\s"]+|"[^"]*")+/g) ?? []
  return Object.values(box.messages)
    .filter((m) => {
      const has = (id: string) => m.labelIds.includes(id)
      if (
        p.get('includeSpamTrash') !== 'true' &&
        !tokens.some((t) => /^in:(anywhere|trash|spam)$/.test(t)) &&
        (has('TRASH') || has('SPAM'))
      )
        return false
      if (!p.getAll('labelIds').every(has)) return false
      return tokens.every((raw) => {
        const neg = raw.startsWith('-')
        const token = (neg ? raw.slice(1) : raw).replaceAll('"', '')
        const index = token.indexOf(':')
        const op = index < 0 ? '' : token.slice(0, index),
          value = token.slice(index + 1)
        const field = (name: string) =>
          header(m.payload.headers, name).toLowerCase()
        let match: boolean
        switch (op) {
          case 'from':
          case 'subject':
          case 'to':
            match = field(op).includes(value)
            break
          case 'label':
          case 'is':
          case 'in':
            match =
              value === 'anywhere' ||
              m.labelIds.some(
                (id) =>
                  id.toLowerCase() === value ||
                  box.labels[id]?.name.toLowerCase() === value,
              )
            break
          case 'rfc822msgid':
            match =
              field('message-id').replace(/^<|>$/g, '') ===
              value.replace(/^<|>$/g, '')
            break
          case 'has':
            match =
              value === 'attachment' &&
              Object.values(m.attachments).length > 0 &&
              /filename=/i.test(Buffer.from(m.raw, 'base64url').toString())
            break
          case 'after':
          case 'before': {
            const t = /^\d+$/.test(value)
              ? Number(value) * 1000
              : Date.parse(value.replaceAll('/', '-'))
            match = op === 'after' ? +m.internalDate >= t : +m.internalDate < t
            break
          }
          case 'newer_than':
          case 'older_than': {
            const age = /^(\d+)([dmy])$/.exec(value)
            const t = age
              ? now -
                Number(age[1]) *
                  86400000 *
                  ({ d: 1, m: 30, y: 365 }[age[2]!] ?? 1)
              : NaN
            match =
              op === 'newer_than' ? +m.internalDate >= t : +m.internalDate < t
            break
          }
          default:
            match = [
              m.searchText,
              field('subject'),
              field('from'),
              field('to'),
              field('cc'),
            ]
              .join(' ')
              .toLowerCase()
              .includes(token)
        }
        return neg ? !match : match
      })
    })
    .sort(
      (a, b) => +b.internalDate - +a.internalDate || b.id.localeCompare(a.id),
    )
}
export function view(m: Message, p: URLSearchParams) {
  const { trashRestore, attachments, searchText, raw, payload, ...common } = m
  switch (p.get('format') ?? 'full') {
    case 'full':
      return { ...common, payload }
    case 'raw':
      return { ...common, raw }
    case 'minimal':
      return { id: m.id, threadId: m.threadId, labelIds: m.labelIds }
    case 'metadata': {
      const names = p.getAll('metadataHeaders').map((n) => n.toLowerCase())
      return {
        ...common,
        payload: {
          headers: payload.headers.filter(
            (h) => !names.length || names.includes(h.name.toLowerCase()),
          ),
        },
      }
    }
    default:
      return fail(400, 'Invalid format')
  }
}
// Freeze ordered identifiers for each pagination sequence, including its original query.
export function pager() {
  const cursors = new Map<
    string,
    { key: string; ids: string[]; total: number; watermark?: number }
  >()
  let serial = 0
  return function page<T>(
    u: URL,
    rows: T[],
    id: (row: T) => string,
    field = 'maxResults',
    watermark?: number,
  ) {
    const p = u.searchParams,
      limit = Number(p.get(field) ?? 100)
    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > (field === 'pageSize' ? 1000 : 500)
    )
      fail(400, 'Invalid page size')
    const params = new URLSearchParams(p)
    params.delete('pageToken')
    params.sort()
    const key = u.pathname + '?' + params,
      token = p.get('pageToken')
    const cursor = token ? cursors.get(token) : undefined
    if (token && cursor?.key !== key) fail(400, 'Invalid page token')
    const map = new Map(rows.map((row) => [id(row), row]))
    const ids = cursor ? cursor.ids.filter((i) => map.has(i)) : [...map.keys()]
    watermark = cursor?.watermark ?? watermark
    const total = cursor?.total ?? ids.length
    let nextPageToken: string | undefined
    if (ids.length > limit) {
      nextPageToken = (++serial).toString(36)
      cursors.set(nextPageToken, {
        key,
        ids: ids.slice(limit),
        total,
        watermark,
      })
      if (cursors.size > 4096) cursors.delete(cursors.keys().next().value!)
    }
    return {
      items: ids.slice(0, limit).map((i) => map.get(i)!),
      nextPageToken,
      total,
      watermark,
    }
  }
}
